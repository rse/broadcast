/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import { parse as parseYAML, stringify as stringifyYAML } from "yaml"
import * as v                        from "valibot"
import { DrizzleQueryError }         from "drizzle-orm"
import type MQTTp                    from "mqtt-plus"
import { API }                       from "broadcast-common"
import Log                           from "./app-log.js"
import DB, { ConflictError }         from "./app-db-dao.js"
import { AuthorizationError, emailPattern, type Session } from "./app-db-auth.js"
import type {
    Graph, Event, AgendaPoint, Channel, Resource, ResourceProviderParam, User, Message,
    EventStatistic, ChannelStatistic, UserStatistic
} from "./app-db-types.js"
import type { Config }               from "./app-config.js"
import Auth, { AuthenticationError, stranger } from "./app-auth.js"
import type Translate                from "./app-translate.js"
import { sentiment }                 from "./app-sentiment.js"
import type { Endpoints }            from "./app-service.js"

/*  the maximum length of a message text, bounding what a single call stores  */
const textMax = 4000

/*  the first and the longest delay (in milliseconds) of the retries of a
    failed translation (SPEC-FV translation)  */
const translateRetryMin = 5 * 1000
const translateRetryMax = 5 * 60 * 1000

/*  the syntax of an email address, as far as the access list needs it  */
const emailSyntax = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/*  ==== WIRE FORMS (SPEC-DM rows to and from the shared contract) ========  */

/*  the ISO-8601 form of a timestamp  */
const iso = (date: Date): string => date.toISOString()

/*  a relation a query loaded, failing loudly if it did not  */
const loaded = <T>(relation: T | undefined, name: string): T => {
    if (relation === undefined)
        throw new Error(`relation "${name}" not loaded`)
    return relation
}

/*  the attributes of an object by their names, as far as present  */
const pick = <T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Pick<T, K> => {
    const result = {} as Pick<T, K>
    for (const key of keys)
        if (key in obj)
            result[key] = obj[key]
    return result
}

/*  an object without some of its attributes  */
const omit = <T extends object, K extends keyof T>(obj: T, keys: readonly K[]): Omit<T, K> =>
    Object.fromEntries(Object.entries(obj)
        .filter(([ key ]) => !(keys as readonly PropertyKey[]).includes(key))) as Omit<T, K>

/*  the wire forms of the rows  */
const eventOut = (event: Event): API.Event =>
    ({ ...event, begin: iso(event.begin), end: iso(event.end) })
const agendaOut = (agendaPoint: Graph<AgendaPoint>): API.AgendaPoint =>
    ({ ...agendaPoint, correspondingTags: loaded(agendaPoint.correspondingTags, "correspondingTags").map((tag) => tag.questionTagId) })
const resourceOut = (resource: Graph<Resource>, url: string | null): API.Resource =>
    ({ ...resource, params: loaded(resource.params, "params"), url })
const channelOut = (channel: Graph<Channel>, urls: Map<string, string | null>): API.Channel => {
    const resources = loaded(channel.resources, "resources")
        .map((resource) => resourceOut(resource, urls.get(resource.resourceId) ?? null))
    return { ...channel, resources }
}

/*  the placeholders of a provider URL template and the keys they name  */
const placeholder  = /\{(?<key>[A-Za-z0-9_-]+)\}/g
const placeholders = (template: string): string[] =>
    [ ...new Set([ ...template.matchAll(placeholder) ].map((m) => m.groups!.key)) ]
const userOut = (user: Graph<User>): API.User =>
    ({ ...user, roles: loaded(user.roles, "roles") })
const eventStatisticOut = (statistic: EventStatistic): API.EventStatistic =>
    ({ ...statistic, timestamp: iso(statistic.timestamp) })
const channelStatisticOut = (statistic: ChannelStatistic): API.ChannelStatistic =>
    ({ ...statistic, timestamp: iso(statistic.timestamp) })
const userStatisticOut = (statistic: UserStatistic): API.UserStatistic =>
    ({ ...omit(statistic, [ "userId" ]), timestamp: iso(statistic.timestamp) })

/*  the wire form of a message, where the sender email is withheld for an
    anonymous sender, and the like and the authorship are the ones of a
    requesting session, absent for a pushed message  */
const messageOut = (message: Graph<Message>, session: Session | null): API.Message => ({
    messageId:           message.messageId,
    version:             message.version,
    eventId:             message.eventId,
    type:                message.type,
    timestamp:           iso(message.timestamp),
    timestampAnswered:   message.timestampAnswered === null ? null : iso(message.timestampAnswered),
    state:               message.state,
    originalLanguage:    message.originalLanguage,
    senderName:          message.senderName,
    senderEmail:         message.senderName === "Anonymous" ? null : (loaded(message.sender, "sender")?.email ?? null),
    senderId:            message.senderId,
    presenterAnnotation: message.presenterAnnotation,
    likes:               message.likes,
    sentimentScore:      message.sentimentScore,
    edited:              message.edited,
    replyToId:           message.replyToId,
    predecessorId:       message.predecessorId,
    texts:               loaded(message.texts, "texts"),
    questionTags:        loaded(message.questionTags, "questionTags").map((tag) => tag.questionTagId),
    ...(session === null ? {} : {
        liked:           loaded(message.liker, "liker").length > 0,
        own:             message.senderId !== null && message.senderId === session.user?.userId
    })
})

/*  the public form of a message every attendee sees (SPEC-AM attendee-read-message)  */
const messagePublic = (message: API.Message): API.MessagePublic =>
    omit(message, [ "senderId", "sentimentScore", "presenterAnnotation", "predecessorId" ])

/*  the event attributes a client sets, with their timestamps parsed  */
const eventIn = (wire: Partial<API.Event>): Partial<Event> => {
    const { begin, end, ...rest }: Partial<Pick<API.Event, (typeof API.eventAttributes)[number]>> =
        pick(wire, API.eventAttributes)

    /*  reject an access email pattern which is no regular expression, as it
        would otherwise fail every later login check  */
    if (rest.accessEmailPattern !== undefined) {
        try {
            emailPattern(rest.accessEmailPattern)
        }
        catch {
            throw new Error(`invalid access email pattern "${rest.accessEmailPattern}"`)
        }
    }

    /*  reject a token validity which is no positive number of minutes  */
    if (rest.authTokenValidity !== undefined && !(Number.isInteger(rest.authTokenValidity) && rest.authTokenValidity >= 1))
        throw new Error(`invalid authorization token validity "${rest.authTokenValidity}"`)
    return {
        ...rest,
        ...(begin === undefined ? {} : { begin: new Date(begin) }),
        ...(end   === undefined ? {} : { end:   new Date(end) })
    }
}

/*  the structure of a portable event (SPEC-FR event-portability): its
    settings, tags, agenda, and channels, but none of its personal data  */
const PortableSchema = v.strictObject({
    event:    v.record(v.picklist(API.eventAttributes), v.unknown()),
    tags:     v.array(v.strictObject({ text: v.string(), moderatorOnly: v.boolean(), group: v.string() })),
    agenda:   v.array(v.strictObject({ text: v.string(), orderPosition: v.number(), tags: v.array(v.string()) })),
    channels: v.array(v.strictObject({
        name:      v.string(),
        default:   v.boolean(),
        resources: v.array(v.strictObject({
            providerId: v.string(),
            active:     v.boolean(),
            params:     v.array(v.strictObject({ key: v.string(), value: v.string() }))
        }))
    }))
})
type Portable = v.InferOutput<typeof PortableSchema>

/*  ==== API ==============================================================  */

/*  the business services of the server (SPEC-FV service): every service of
    the shared contract resolves the credential of its caller into a
    session (see "app-auth.ts"), performs the operation through the DAOs of
    the persistence layer, which authorize it, and pushes the resulting
    change live (SPEC-QP reactivity): the data every attendee may see onto
    the public topic of the event, and a notice without data onto the
    operator topic and the topics of the affected sessions, whose clients
    re-read the change through an authorized call. The services accept only
    the attributes a client may set, as the persistence layer trusts the
    objects it receives.  */
export default class Api {
    constructor (
        private log:        Log,
        private db:         DB,
        private auth:       Auth,
        private translator: Translate,
        private providers:  Config["providers"],
        private mqttp:      MQTTp<Endpoints>
    ) {}

    /*  ==== INTERNAL HELPERS =================================================  */

    /*  register a service of the shared contract, dropping the trailing
        MQTT+ info parameter and logging its failures, where the expected
        refusals of a caller are logged less prominently  */
    private async serve<K extends keyof API.Services> (name: K,
        handler: (...params: Parameters<API.Services[K]>) => Promise<ReturnType<API.Services[K]>>): Promise<void> {
        const callback = async (...args: unknown[]): Promise<unknown> => {
            try {
                return await handler(...(args.slice(0, -1) as Parameters<API.Services[K]>))
            }
            catch (err: unknown) {
                /*  withhold the internals of a failed database query (its SQL
                    and parameters) from the caller, logging them instead  */
                if (err instanceof DrizzleQueryError) {
                    this.log.write("error", `api: ${name}: ${err.message} (${err.cause?.message ?? "no cause"})`)
                    throw new Error("internal server error", { cause: err })
                }
                const expected = err instanceof AuthenticationError
                    || err instanceof AuthorizationError
                    || err instanceof ConflictError
                const message  = err instanceof Error ? err.message : String(err)
                this.log.write(expected ? "info" : "warning", `api: ${name}: ${message}`)
                throw err
            }
        }
        await this.mqttp.service(name as never, callback as never)
    }

    /*  the session of any attendee of an event, which decides what is pushed
        publicly: holding no messages of its own, it reads exactly what every
        attendee of the event may read  */
    private audience (eventId: string): Session {
        return { role: "attendee", user: stranger(eventId) }
    }

    /*  push a change onto the public topic of an event  */
    private publish (eventId: string, change: API.PublicChange): void {
        this.mqttp.emit(API.topicPublic(eventId), change).catch((err: unknown) => {
            this.log.write("warning", `api: failed to push public change: ${err instanceof Error ? err.message : String(err)}`)
        })
    }

    /*  push a notice onto the operator topic of an event  */
    private notice (eventId: string, notice: API.Notice): void {
        this.mqttp.emit(API.topicOperator(eventId), notice).catch((err: unknown) => {
            this.log.write("warning", `api: failed to push operator notice: ${err instanceof Error ? err.message : String(err)}`)
        })
    }

    /*  push a notice onto the topics of the sessions of a user within an event  */
    private async noticeUser (eventId: string, userId: string, notice: API.Notice): Promise<void> {
        for (const sessionId of await this.auth.sessionsOf(eventId, userId))
            this.noticeSession(eventId, sessionId, notice)
    }

    /*  push a notice onto the topic of a session  */
    private noticeSession (eventId: string, sessionId: string, notice: API.Notice): void {
        this.mqttp.emit(API.topicSession(eventId, sessionId), notice).catch((err: unknown) => {
            this.log.write("warning", `api: failed to push session notice: ${err instanceof Error ? err.message : String(err)}`)
        })
    }

    /*  push the change of the event settings  */
    private pushEvent (event: Event): void {
        this.publish(event.eventId, { kind: "event", event: pick(eventOut(event), API.eventPublicAttributes) })
        this.notice(event.eventId, { kind: "event", id: event.eventId })
    }

    /*  push the change of the agenda of an event  */
    private async pushAgenda (eventId: string): Promise<void> {
        const agenda = await this.db.agendaPoint.list(this.audience(eventId), eventId)
        this.publish(eventId, { kind: "agenda", agenda: agenda.map(agendaOut) })
        this.notice(eventId, { kind: "agenda" })
    }

    /*  push the change of the question tags of an event  */
    private async pushTags (eventId: string): Promise<void> {
        const tags = await this.db.questionTag.list(this.audience(eventId), eventId)
        this.publish(eventId, { kind: "tags", tags })
        this.notice(eventId, { kind: "tags" })
    }

    /*  push the change of the channels of an event, so the attendee clients
        follow the active resource of their watched channel and fall back to
        the default channel once it is deleted (SPEC-QP failover, SPEC-DR
        initial-channel)  */
    private async pushChannels (eventId: string): Promise<void> {
        const channels = await this.db.channel.list(this.audience(eventId), eventId)
        const urls     = await this.urlsOf(eventId)
        this.publish(eventId, { kind: "channels", channels: channels.map((channel) => channelOut(channel, urls)) })
        this.notice(eventId, { kind: "channels" })
    }

    /*  the configured streaming provider of an id, rejecting an unknown one  */
    private provider (providerId: string): Config["providers"][string] {
        const provider = this.providers[providerId]
        if (provider === undefined)
            throw new Error(`unknown streaming provider "${providerId}"`)
        return provider
    }

    /*  the playable URL of a resource: the URL template of its provider with
        every placeholder replaced by the value of the parameter of its key,
        or null while the provider is unknown or a parameter is missing  */
    private urlOf (providerId: string, params: ResourceProviderParam[]): string | null {
        const provider = this.providers[providerId]
        if (provider === undefined)
            return null
        let missing = false
        const url = provider.url.replace(placeholder, (_, key: string) => {
            const value = params.find((param) => param.providerId === providerId && param.key === key)?.value ?? ""
            if (value === "")
                missing = true
            return value
        })
        return missing ? null : url
    }

    /*  the playable URLs of the resources of an event, resolved from all
        their parameters, independent of what the session may read of them  */
    private async urlsOf (eventId: string): Promise<Map<string, string | null>> {
        const urls     = new Map<string, string | null>()
        const channels = await this.db.channel.list(this.auth.system(), eventId)
        for (const channel of channels)
            for (const resource of loaded(channel.resources, "resources"))
                urls.set(resource.resourceId, this.urlOf(resource.providerId, loaded(resource.params, "params")))
        return urls
    }

    /*  whether a message is visible to every attendee of its event  */
    private async visible (message: Message): Promise<boolean> {
        return this.db.permitted(this.audience(message.eventId), "read", "Message", message)
    }

    /*  push the change of a message: its public form if every attendee may
        see it, its revocation if every attendee could see it before, and a
        notice to the operators and to the sessions of its sender and of the
        sender of the message it replies to, which follow their own pending
        messages and their support conversation  */
    private async pushMessage (message: Graph<Message>, wasVisible: boolean): Promise<void> {
        const eventId = message.eventId
        if (await this.visible(message))
            this.publish(eventId, { kind: "message", message: messagePublic(messageOut(message, null)) })
        else if (wasVisible)
            this.publish(eventId, { kind: "message-revoked", messageId: message.messageId })
        this.notice(eventId, { kind: "message", id: message.messageId })
        const users = new Set<string>()
        if (message.senderId !== null)
            users.add(message.senderId)
        if (message.replyToId !== null) {
            const parent = await this.db.message.read(this.auth.system(), message.replyToId)
            if (parent?.senderId !== null && parent?.senderId !== undefined)
                users.add(parent.senderId)
        }
        for (const userId of users)
            await this.noticeUser(eventId, userId, { kind: "message", id: message.messageId })
    }

    /*  the form of a message a session sees  */
    private messageView (session: Session, message: Graph<Message>): API.Message | API.MessagePublic {
        const wire = messageOut(message, session)
        return session.role === "attendee" ? messagePublic(wire) : wire
    }

    /*  ensure the original text of a message is acceptable  */
    private checkText (text: string): void {
        if (text.trim() === "")
            throw new Error("empty message text")
        if (text.length > textMax)
            throw new Error(`message text exceeds ${textMax} characters`)
    }

    /*  translate the original text of a message into the other supported
        languages in the background (SPEC-FV translation), storing each
        translation only while the original text is unchanged, and pushing
        the message again once translated (SPEC-SP translation-service),
        where a failed translation is retried with a doubling delay, while
        the original text stays shown, until it succeeds, the text changes,
        or the event finishes  */
    private translate (message: Graph<Message>): void {
        if (!this.translator.enabled())
            return
        const original = loaded(message.texts, "texts").find((text) => text.language === message.originalLanguage)
        if (original === undefined)
            return
        const run = async () => {
            const system = this.auth.system()
            for (const language of API.languages) {
                if (language === message.originalLanguage)
                    continue
                const text    = await this.translator.translate(original.text, message.originalLanguage, language)
                const current = await this.db.message.read(system, message.messageId)
                if (current === undefined)
                    return
                const texts   = loaded(current.texts, "texts")
                if (texts.find((t) => t.language === current.originalLanguage)?.text !== original.text)
                    return
                if (texts.some((t) => t.language === language))
                    continue
                await this.db.messageText.create(system, { messageId: message.messageId, language, text })
                const translated = this.db.found(await this.db.message.read(system, message.messageId), "Message", message.messageId)
                await this.pushMessage(translated, await this.visible(translated))
            }
        }
        const attempt = (delay: number) => {
            run().catch(async (err: unknown) => {
                this.log.write("warning", `api: failed to translate Message "${message.messageId}" ` +
                    `(retrying in ${delay / 1000}s): ${err instanceof Error ? err.message : String(err)}`)
                const event = await this.db.event.read(this.auth.system(), message.eventId)
                if (event === undefined || event.state === "finished")
                    return
                setTimeout(() => { attempt(Math.min(delay * 2, translateRetryMax)) }, delay).unref()
            }).catch((err: unknown) => {
                this.log.write("error", `api: failed to schedule translation retry of Message "${message.messageId}": ${err instanceof Error ? err.message : String(err)}`)
            })
        }
        attempt(translateRetryMin)
    }

    /*  the event a channel belongs to  */
    private async eventOfChannel (channelId: string): Promise<string> {
        return this.db.found(await this.db.channel.read(this.auth.system(), channelId), "Channel", channelId).eventId
    }

    /*  the event a resource belongs to  */
    private async eventOfResource (resourceId: string): Promise<string> {
        const resource = this.db.found(await this.db.resource.read(this.auth.system(), resourceId), "Resource", resourceId)
        return this.eventOfChannel(resource.channelId)
    }

    /*  the event a user belongs to  */
    private async eventOfUser (userId: string): Promise<string> {
        const user = this.db.found(await this.db.user.read(this.auth.system(), userId), "User", userId)
        if (user.eventId === null)
            throw new Error(`User "${userId}" belongs to no event`)
        return user.eventId
    }

    /*  ==== SERVICES =========================================================  */

    /*  provide all services of the shared contract  */
    async provide (): Promise<void> {
        await this.provideAuth()
        await this.provideEvents()
        await this.provideAgenda()
        await this.provideChannels()
        await this.provideUsers()
        await this.provideMessages()
        await this.provideStatistics()
        this.log.write("info", "providing the business services")
    }

    /*  the services of the login (SPEC-UC authenticate)  */
    private async provideAuth (): Promise<void> {
        await this.serve("auth/landing", async (eventId) => {
            const event = this.db.found(await this.db.event.read(this.auth.system(), eventId), "Event", eventId)
            return pick(eventOut(event), API.eventLandingAttributes)
        })
        await this.serve("auth/challenge", async (eventId, email) => {
            await this.auth.challenge(eventId, email)
        })
        await this.serve("auth/login", async (eventId, email, token, consent) => {
            const { login, closed } = await this.auth.login(eventId, email, token, consent)
            for (const sessionId of closed)
                this.noticeSession(eventId, sessionId, { kind: "session" })
            return login
        })
        await this.serve("auth/logout", async (cred) => {
            await this.auth.logout(cred)
        })
    }

    /*  the services of the events (SPEC-UC configure-event, publish-start-finish, administer-event)  */
    private async provideEvents (): Promise<void> {
        await this.serve("event/list", async (cred) => {
            const session = await this.auth.resolve(cred)
            const events  = await this.db.event.list(session)
            return events.map(eventOut)
        })
        await this.serve("event/read", async (cred, eventId) => {
            const session = cred === null ? await this.auth.visitor(eventId) : await this.auth.resolve(cred)
            const event   = eventOut(this.db.found(await this.db.event.read(session, eventId), "Event", eventId))
            return session.role === "attendee" ? pick(event, API.eventPublicAttributes) : event
        })
        await this.serve("event/create", async (cred, draft) => {
            const session = await this.auth.resolve(cred)
            const event   = await this.db.event.create(session,
                { ...eventIn(draft), title: draft.title, begin: new Date(draft.begin), end: new Date(draft.end) })
            return eventOut(event)
        })
        await this.serve("event/update", async (cred, event) => {
            const session = await this.auth.resolve(cred)
            const row     = this.db.found(await this.db.event.read(session, event.eventId), "Event", event.eventId)
            const stored  = await this.db.event.update(session, { ...row, ...eventIn(event), version: event.version })
            this.pushEvent(stored)
            return eventOut(stored)
        })
        await this.serve("event/delete", async (cred, event) => {
            const session = await this.auth.resolve(cred)
            const row     = this.db.found(await this.db.event.read(session, event.eventId), "Event", event.eventId)
            await this.db.event.delete(session, { ...row, version: event.version })
            this.notice(event.eventId, { kind: "event", id: event.eventId })
        })
        await this.serve("event/transition", async (cred, event, transition) => {
            const session = await this.auth.resolve(cred)
            const row     = this.db.found(await this.db.event.read(session, event.eventId), "Event", event.eventId)
            const based   = { ...row, version: event.version }
            let stored: Event
            switch (transition) {
                case "publish": stored = await this.db.event.publish(session, based); break
                case "start":   stored = await this.db.event.start(session, based);   break
                case "finish":  stored = await this.db.event.finish(session, based);  break
                default:        throw new Error(`unknown Event transition "${String(transition)}"`)
            }
            this.pushEvent(stored)
            return eventOut(stored)
        })
        await this.serve("event/export", async (cred, eventId) => {
            const session  = await this.auth.resolve(cred)
            const event    = this.db.found(await this.db.event.read(session, eventId), "Event", eventId)
            const tags     = await this.db.questionTag.list(session, eventId)
            const agenda   = await this.db.agendaPoint.list(session, eventId)
            const channels = await this.db.channel.list(session, eventId)
            const textOf   = new Map(tags.map((tag) => [ tag.questionTagId, tag.text ]))
            const portable: Portable = {
                event:    omit(pick(eventOut(event), API.eventAttributes), [ "activeAgendaPointId" ]),
                tags:     tags.map((tag) => pick(tag, [ "text", "moderatorOnly", "group" ])),
                agenda:   agenda.map((agendaPoint) => ({
                    text:          agendaPoint.text,
                    orderPosition: agendaPoint.orderPosition,
                    tags:          loaded(agendaPoint.correspondingTags, "correspondingTags")
                        .map((tag) => this.db.found(textOf.get(tag.questionTagId), "QuestionTag", tag.questionTagId))
                })),
                channels: channels.map((channel) => ({
                    name:      channel.name,
                    default:   channel.default,
                    resources: loaded(channel.resources, "resources").map((resource) => ({
                        providerId: resource.providerId,
                        active:     resource.active,
                        params:     loaded(resource.params, "params").map((param) => pick(param, [ "key", "value" ]))
                    }))
                }))
            }
            return stringifyYAML(portable)
        })
        await this.serve("event/import", async (cred, yaml) => {
            const session  = await this.auth.resolve(cred)
            const portable = v.parse(PortableSchema, parseYAML(yaml))
            const draft    = portable.event as Partial<API.Event>
            if (draft.title === undefined || draft.begin === undefined || draft.end === undefined)
                throw new Error("portable event lacks its title, begin, or end")
            for (const channel of portable.channels)
                for (const resource of channel.resources)
                    this.provider(resource.providerId)
            const event    = await this.db.event.create(session,
                { ...eventIn(draft), title: draft.title, begin: new Date(draft.begin), end: new Date(draft.end) })
            const eventId  = event.eventId
            const idOf     = new Map<string, string>()
            for (const tag of portable.tags) {
                const created = await this.db.questionTag.create(session, { ...tag, eventId })
                idOf.set(tag.text, created.questionTagId)
            }
            for (const agendaPoint of portable.agenda)
                await this.db.agendaPoint.create(session, { eventId, text: agendaPoint.text, orderPosition: agendaPoint.orderPosition },
                    agendaPoint.tags.map((text) => this.db.found(idOf.get(text), "QuestionTag", text)))
            for (const channel of portable.channels) {
                const { channelId } = await this.db.channel.create(session, { eventId, ...pick(channel, [ "name", "default" ]) })
                for (const resource of channel.resources) {
                    const { resourceId, providerId } = await this.db.resource.create(session,
                        { channelId, ...pick(resource, [ "providerId", "active" ]) })
                    for (const param of resource.params)
                        await this.db.resourceProviderParam.create(session, { resourceId, providerId, ...param })
                }
            }
            this.log.write("info", `api: imported Event "${eventId}"`)
            return eventOut(event)
        })
    }

    /*  the services of the agenda and the question tags (SPEC-UC configure-event-agenda, configure-event-tags)  */
    private async provideAgenda (): Promise<void> {
        await this.serve("agenda/list", async (cred, eventId) => {
            const session = await this.auth.resolve(cred)
            const agenda  = await this.db.agendaPoint.list(session, eventId)
            return agenda.map(agendaOut)
        })
        await this.serve("agenda/create", async (cred, draft) => {
            const session = await this.auth.resolve(cred)
            const created = await this.db.agendaPoint.create(session,
                pick(draft, [ "eventId", "text", "orderPosition" ]), draft.correspondingTags ?? [])
            await this.pushAgenda(created.eventId)
            return agendaOut(created)
        })
        await this.serve("agenda/update", async (cred, agendaPoint) => {
            const session = await this.auth.resolve(cred)
            const id      = agendaPoint.agendaPointId
            const row     = this.db.found(await this.db.agendaPoint.read(session, id), "AgendaPoint", id)
            const stored  = await this.db.agendaPoint.update(session, {
                ...row,
                ...pick(agendaPoint, [ "text", "orderPosition" ]),
                ...("correspondingTags" in agendaPoint ? {
                    correspondingTags: agendaPoint.correspondingTags.map((questionTagId) => ({ agendaPointId: id, questionTagId }))
                } : {}),
                version: agendaPoint.version
            })
            await this.pushAgenda(stored.eventId)
            return agendaOut(stored)
        })
        await this.serve("agenda/delete", async (cred, agendaPoint) => {
            const session = await this.auth.resolve(cred)
            const id      = agendaPoint.agendaPointId
            const row     = this.db.found(await this.db.agendaPoint.read(session, id), "AgendaPoint", id)
            await this.db.agendaPoint.delete(session, { ...row, version: agendaPoint.version })
            await this.pushAgenda(row.eventId)
        })
        await this.serve("tag/list", async (cred, eventId) => {
            const session = await this.auth.resolve(cred)
            return this.db.questionTag.list(session, eventId)
        })
        await this.serve("tag/create", async (cred, draft) => {
            const session = await this.auth.resolve(cred)
            const created = await this.db.questionTag.create(session, pick(draft, [ "eventId", "text", "moderatorOnly", "group" ]))
            await this.pushTags(created.eventId)
            return created
        })
        await this.serve("tag/update", async (cred, tag) => {
            const session = await this.auth.resolve(cred)
            const id      = tag.questionTagId
            const row     = this.db.found(await this.db.questionTag.read(session, id), "QuestionTag", id)
            const stored  = await this.db.questionTag.update(session,
                { ...row, ...pick(tag, [ "text", "moderatorOnly", "group" ]), version: tag.version })
            await this.pushTags(stored.eventId)
            return stored
        })
        await this.serve("tag/delete", async (cred, tag) => {
            const session = await this.auth.resolve(cred)
            const id      = tag.questionTagId
            const row     = this.db.found(await this.db.questionTag.read(session, id), "QuestionTag", id)
            await this.db.questionTag.delete(session, { ...row, version: tag.version })
            await this.pushTags(row.eventId)
        })
    }

    /*  the services of the channels, resources, and provider parameters
        (SPEC-UC configure-event-channels, switch-provider)  */
    private async provideChannels (): Promise<void> {
        await this.serve("provider/list", async (cred) => {
            await this.auth.resolve(cred)
            return Object.entries(this.providers).map(([ providerId, provider ]) =>
                ({ providerId, name: provider.name, keys: placeholders(provider.url) }))
        })
        await this.serve("channel/list", async (cred, eventId) => {
            const session  = cred === null ? await this.auth.visitor(eventId) : await this.auth.resolve(cred)
            const channels = await this.db.channel.list(session, eventId)
            const urls     = await this.urlsOf(eventId)
            return channels.map((channel) => channelOut(channel, urls))
        })
        await this.serve("channel/create", async (cred, draft) => {
            const session = await this.auth.resolve(cred)
            const created = await this.db.channel.create(session, pick(draft, [ "eventId", "name", "default" ]))
            await this.pushChannels(created.eventId)
            return { ...created, resources: [] }
        })
        await this.serve("channel/update", async (cred, channel) => {
            const session = await this.auth.resolve(cred)
            const id      = channel.channelId
            const row     = this.db.found(await this.db.channel.read(session, id), "Channel", id)
            const stored  = await this.db.channel.update(session,
                { ...row, ...pick(channel, [ "name", "default" ]), version: channel.version })
            await this.pushChannels(stored.eventId)
            const listed  = await this.db.channel.list(session, stored.eventId)
            const urls    = await this.urlsOf(stored.eventId)
            return channelOut(this.db.found(listed.find((c) => c.channelId === id), "Channel", id), urls)
        })
        await this.serve("channel/delete", async (cred, channel) => {
            const session = await this.auth.resolve(cred)
            const id      = channel.channelId
            const row     = this.db.found(await this.db.channel.read(session, id), "Channel", id)
            await this.db.channel.delete(session, { ...row, version: channel.version })
            await this.pushChannels(row.eventId)
        })
        await this.serve("resource/create", async (cred, draft) => {
            const session = await this.auth.resolve(cred)
            this.provider(draft.providerId)
            const created = await this.db.resource.create(session, pick(draft, [ "channelId", "providerId", "active" ]))
            await this.pushChannels(await this.eventOfChannel(created.channelId))
            return { ...created, params: [], url: this.urlOf(created.providerId, []) }
        })
        await this.serve("resource/update", async (cred, resource) => {
            const session = await this.auth.resolve(cred)
            const id      = resource.resourceId
            const row     = this.db.found(await this.db.resource.read(session, id), "Resource", id)
            if ("providerId" in resource)
                this.provider(resource.providerId)
            await this.db.resource.update(session,
                { ...omit(row, [ "params" ]), ...pick(resource, [ "providerId", "active" ]), version: resource.version })
            await this.pushChannels(await this.eventOfChannel(row.channelId))
            const stored  = this.db.found(await this.db.resource.read(session, id), "Resource", id)
            const all     = this.db.found(await this.db.resource.read(this.auth.system(), id), "Resource", id)
            return resourceOut(stored, this.urlOf(all.providerId, loaded(all.params, "params")))
        })
        await this.serve("resource/delete", async (cred, resource) => {
            const session = await this.auth.resolve(cred)
            const id      = resource.resourceId
            const row     = this.db.found(await this.db.resource.read(session, id), "Resource", id)
            const eventId = await this.eventOfChannel(row.channelId)
            await this.db.resource.delete(session, { ...omit(row, [ "params" ]), version: resource.version })
            await this.pushChannels(eventId)
        })
        await this.serve("param/create", async (cred, draft) => {
            const session  = await this.auth.resolve(cred)
            const resource = this.db.found(await this.db.resource.read(session, draft.resourceId), "Resource", draft.resourceId)
            if (draft.providerId !== resource.providerId
                || !placeholders(this.provider(draft.providerId).url).includes(draft.key))
                throw new Error(`parameter "${draft.key}" not defined for provider "${draft.providerId}" of Resource "${resource.resourceId}"`)
            const created = await this.db.resourceProviderParam.create(session,
                pick(draft, [ "resourceId", "providerId", "key", "value" ]))
            await this.pushChannels(await this.eventOfResource(created.resourceId))
            return created
        })
        await this.serve("param/update", async (cred, param) => {
            const session = await this.auth.resolve(cred)
            const row     = this.db.found(await this.db.resourceProviderParam.read(session, param), "ResourceProviderParam", param.key)
            const stored  = await this.db.resourceProviderParam.update(session,
                { ...row, ...pick(param, [ "value" ]), version: param.version })
            await this.pushChannels(await this.eventOfResource(stored.resourceId))
            return stored
        })
        await this.serve("param/delete", async (cred, param) => {
            const session = await this.auth.resolve(cred)
            const row     = this.db.found(await this.db.resourceProviderParam.read(session, param), "ResourceProviderParam", param.key)
            const eventId = await this.eventOfResource(row.resourceId)
            await this.db.resourceProviderParam.delete(session, { ...row, version: param.version })
            await this.pushChannels(eventId)
        })
    }

    /*  the services of the access list, the roles, and the registration
        exchange (SPEC-UC configure-event-access, configure-event-roles, create-event)  */
    private async provideUsers (): Promise<void> {
        await this.serve("user/list", async (cred, eventId) => {
            const session = await this.auth.resolve(cred)
            const users   = await this.db.user.list(session, eventId)
            return users.map(userOut)
        })
        await this.serve("user/create", async (cred, draft) => {
            const session = await this.auth.resolve(cred)
            const email   = API.normalizeEmail(draft.email)
            if (!emailSyntax.test(email))
                throw new Error(`invalid email address "${draft.email}"`)
            if (await this.db.user.readByEmail(session, draft.eventId, email) !== undefined)
                throw new Error(`email address "${email}" already on the access list`)
            const created = await this.db.user.create(session, { ...pick(draft, [ "eventId", "firstname", "lastname" ]), email })
            this.notice(draft.eventId, { kind: "users", id: created.userId })
            return { ...created, roles: [] }
        })
        await this.serve("user/update", async (cred, user) => {
            const session = await this.auth.resolve(cred)
            const id      = user.userId
            const row     = this.db.found(await this.db.user.read(session, id), "User", id)
            const changed = { ...pick(user, [ "email", "firstname", "lastname" ]) }
            if (changed.email !== undefined) {
                changed.email = API.normalizeEmail(changed.email)
                if (!emailSyntax.test(changed.email))
                    throw new Error(`invalid email address "${user.email}"`)
                const other = await this.db.user.readByEmail(session, row.eventId, changed.email)
                if (other !== undefined && other.userId !== id)
                    throw new Error(`email address "${changed.email}" already on the access list`)
            }
            await this.db.user.update(session, { ...omit(row, [ "roles" ]), ...changed, version: user.version })
            const stored  = this.db.found(await this.db.user.read(session, id), "User", id)
            if (stored.eventId !== null)
                this.notice(stored.eventId, { kind: "users", id })
            return userOut(stored)
        })
        await this.serve("user/delete", async (cred, user) => {
            const session = await this.auth.resolve(cred)
            const id      = user.userId
            const row     = this.db.found(await this.db.user.read(session, id), "User", id)
            await this.db.user.delete(session, { ...omit(row, [ "roles" ]), version: user.version })
            if (row.eventId !== null)
                this.notice(row.eventId, { kind: "users", id })
        })
        await this.serve("role/create", async (cred, draft) => {
            const session = await this.auth.resolve(cred)
            const created = await this.db.role.create(session, pick(draft, [ "userId", "type" ]))
            this.notice(await this.eventOfUser(created.userId), { kind: "users", id: created.userId })
            return created
        })
        await this.serve("role/delete", async (cred, role) => {
            const session = await this.auth.resolve(cred)
            const eventId = await this.eventOfUser(role.userId)
            const roles   = await this.db.role.list(session, role.userId)
            const stored  = this.db.found(roles.find((r) => r.roleId === role.roleId), "Role", role.roleId)
            await this.db.role.delete(session, { ...stored, version: role.version })
            this.notice(eventId, { kind: "users", id: role.userId })
        })

        /*  import the attendees of the sheet of the Event Registration System
            into the access list, skipping the ones listed already, and return
            their personal access URLs with a pre-generated token, where the
            token of a previous import is returned unchanged (SPEC-UC
            create-event-import, SPEC-FR registration-import, registration-export)  */
        await this.serve("token/import", async (cred, eventId, attendees) => {
            const session = await this.auth.resolve(cred)
            const emails  = attendees.map((attendee) => API.normalizeEmail(attendee.email))
            const invalid = emails.find((email) => !emailSyntax.test(email))
            if (invalid !== undefined)
                throw new Error(`invalid email address "${invalid}"`)
            const result: API.Access[] = []
            const seen = new Set<string>()
            for (const [ i, attendee ] of attendees.entries()) {
                const email = emails[i]
                if (seen.has(email))
                    continue
                seen.add(email)
                const listed = await this.db.user.readByEmail(session, eventId, email)
                const user   = listed ?? await this.db.user.create(session,
                    { eventId, email, ...pick(attendee, [ "firstname", "lastname" ]) })
                const tokens = await this.db.authorizationToken.list(session, eventId, user.userId)
                const token  = tokens.find((t) => t.state === "issued" && t.validUntil === null) ??
                    await this.db.authorizationToken.create(session, { userId: user.userId, eventId, validUntil: null })
                result.push({ email, created: listed === undefined, token: token.token, url: API.accessURL(eventId, email, token.token) })
            }
            this.notice(eventId, { kind: "users" })
            this.log.write("info", `api: imported ${result.length} attendee(s) into Event "${eventId}"`)
            return result
        })
    }

    /*  the services of the messages (SPEC-UC ask-question, chat-during-event,
        moderate, moderate-chat, present, export-data)  */
    private async provideMessages (): Promise<void> {
        await this.serve("message/list", async (cred, eventId) => {
            const session  = await this.auth.resolve(cred)
            const messages = await this.db.message.list(session, eventId)
            return messages.map((message) => this.messageView(session, message))
        })
        await this.serve("message/read", async (cred, messageId) => {
            const session = await this.auth.resolve(cred)
            return this.messageView(session, this.db.found(await this.db.message.read(session, messageId), "Message", messageId))
        })

        /*  create a message, whose sentiment the server scores itself if the
            event so configures (SPEC-FR server-sentiment), and whose reply
            target has to be a message of the same event the sender may read  */
        await this.serve("message/create", async (cred, draft, text, questionTags) => {
            const session = await this.auth.resolve(cred)
            const data    = pick(draft, [ "eventId", "type", "originalLanguage", "replyToId", "senderName" ])
            if (!(API.languages as readonly string[]).includes(data.originalLanguage))
                throw new Error(`unsupported language "${data.originalLanguage}"`)
            this.checkText(text)
            const event   = this.db.found(await this.db.event.read(this.auth.system(), data.eventId), "Event", data.eventId)
            if (data.replyToId !== undefined && data.replyToId !== null) {
                const parent = await this.db.message.read(session, data.replyToId)
                if (parent === undefined || parent.eventId !== data.eventId)
                    throw new Error(`reply target Message "${data.replyToId}" not found in Event "${data.eventId}"`)
            }
            const sentimentScore = event.sentimentModeratorAnalysis ? sentiment(text, data.originalLanguage) : null
            const created = await this.db.message.create(session, { ...data, sentimentScore }, text, questionTags)
            await this.pushMessage(created, false)
            this.translate(created)
            return this.messageView(session, created)
        })

        /*  update the client-settable attributes of a message, re-translating a changed text  */
        await this.serve("message/update", async (cred, message) => {
            const session = await this.auth.resolve(cred)
            const id      = message.messageId
            const row     = this.db.found(await this.db.message.read(session, id), "Message", id)
            const before  = loaded(row.texts, "texts").find((t) => t.language === row.originalLanguage)?.text
            const after   = message.texts?.find((t) => t.language === row.originalLanguage)?.text
            if (after !== undefined)
                this.checkText(after)
            const wasVisible = await this.visible(row)
            const event   = this.db.found(await this.db.event.read(this.auth.system(), row.eventId), "Event", row.eventId)
            const score   = after !== undefined && after !== before && event.sentimentModeratorAnalysis ?
                sentiment(after, row.originalLanguage) : undefined
            const stored  = await this.db.message.update(session, {
                ...row,
                ...pick(message, [ "type", "presenterAnnotation", "predecessorId" ]),
                ...("texts" in message ? { texts: message.texts } : {}),
                ...("questionTags" in message ? {
                    questionTags: message.questionTags.map((questionTagId) => ({ messageId: id, questionTagId }))
                } : {}),
                version: message.version
            }, score)
            await this.pushMessage(stored, wasVisible)
            if (after !== undefined && after !== before)
                this.translate(stored)
            return this.messageView(session, stored)
        })
        await this.serve("message/delete", async (cred, message) => {
            const session = await this.auth.resolve(cred)
            const id      = message.messageId
            const row     = this.db.found(await this.db.message.read(session, id), "Message", id)
            const wasVisible = await this.visible(row)
            const stored  = await this.db.message.delete(session, { ...row, version: message.version })
            await this.pushMessage(stored, wasVisible)
            return this.messageView(session, stored)
        })
        await this.serve("message/like", async (cred, messageId, liked) => {
            const session = await this.auth.resolve(cred)
            const row     = this.db.found(await this.db.message.read(session, messageId), "Message", messageId)
            const stored  = await this.db.message.like(session, row, liked)
            await this.pushMessage(stored, await this.visible(row))
            return this.messageView(session, stored)
        })
        await this.serve("message/transition", async (cred, message, transition) => {
            const session = await this.auth.resolve(cred)
            const id      = message.messageId
            const row     = this.db.found(await this.db.message.read(session, id), "Message", id)
            const wasVisible = await this.visible(row)
            const based   = { ...row, version: message.version }
            switch (transition) {
                case "accept":  await this.db.message.accept(session, based);  break
                case "reject":  await this.db.message.reject(session, based);  break
                case "forward": await this.db.message.forward(session, based); break
                case "answer":  await this.db.message.answer(session, based);  break
                case "suspend": await this.db.message.suspend(session, based); break
                default:        throw new Error(`unknown Message transition "${String(transition)}"`)
            }
            const stored  = this.db.found(await this.db.message.read(this.auth.system(), id), "Message", id)
            await this.pushMessage(stored, wasVisible)
            return messageOut(stored, session)
        })

        /*  export the attendee inputs of a finished event (SPEC-FR export-inputs)  */
        await this.serve("message/export", async (cred, eventId) => {
            const session = await this.auth.resolve(cred)
            const event   = this.db.found(await this.db.event.read(session, eventId), "Event", eventId)
            if (event.state !== "finished")
                throw new Error(`Event "${eventId}" exports its attendee inputs once finished only`)
            const messages = await this.db.message.list(session, eventId)
            return messages.map((message) => ({
                timestamp:        iso(message.timestamp),
                type:             message.type,
                state:            message.state,
                likes:            message.likes,
                senderName:       message.senderName,
                originalLanguage: message.originalLanguage as API.Language,
                texts:            loaded(message.texts, "texts").map((text) => pick(text, [ "language", "text" ]))
            }))
        })
    }

    /*  the services of the statistics (SPEC-UC export-data-stats)  */
    private async provideStatistics (): Promise<void> {
        /*  record the viewer information a client of a session or an
            anonymous visitor reports periodically (SPEC-FR user-stats,
            channel-stats), which also counts it as connected, where only a
            viewer who may enter the event as an attendee in its current
            state counts, so neither the administrator outside any event nor
            a finished event, whose statistics stay unlinked from their users
            (SPEC-SM userstatistic unlink), records anything  */
        await this.serve("stats/viewer", async (cred, viewer, eventId) => {
            if ((cred === null) !== (eventId === undefined || eventId === null))
                throw new Error("viewer report needs either a credential or the event of an anonymous visitor")
            const session = cred === null ? await this.auth.visitor(eventId!) : await this.auth.resolve(cred)
            const user    = session.user
            const viewed  = user === null ? eventId! : user.eventId
            if (viewed === null)
                return
            const event   = this.db.found(await this.db.event.read(this.auth.system(), viewed), "Event", viewed)
            if (user !== null && !(await this.db.permitted({ role: "attendee", user }, "read", "Event", event)))
                return

            /*  record the watched channel only for a channel of the event  */
            if (viewer.channelId !== undefined && viewer.channelId !== null
                && await this.eventOfChannel(viewer.channelId) !== viewed)
                throw new Error(`Channel "${viewer.channelId}" belongs not to Event "${viewed}"`)
            await this.db.userStatistic.report(this.auth.system(), {
                eventId: viewed,
                userId:  user?.userId ?? null,
                ...pick(viewer, [ "channelId", "browserType", "deviceType", "viewportWidth", "viewportHeight" ])
            })
        })
        await this.serve("stats/read", async (cred, eventId) => {
            const session  = await this.auth.resolve(cred)
            const channels = await this.db.channel.list(session, eventId)
            const event    = await this.db.eventStatistic.list(session, eventId)
            const users    = await this.db.userStatistic.list(session, eventId)
            const perChannel: ChannelStatistic[] = []
            for (const channel of channels)
                perChannel.push(...await this.db.channelStatistic.list(session, channel.channelId))
            return {
                event:    event.map(eventStatisticOut),
                channels: perChannel.map(channelStatisticOut),
                users:    users.map(userStatisticOut)
            }
        })
    }

    /*  notify the operators of an event about a new statistics snapshot  */
    statistics (eventId: string): void {
        this.notice(eventId, { kind: "statistics" })
    }
}

