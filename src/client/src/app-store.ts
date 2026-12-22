/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import { reactive, watch }           from "vue"
import { API }                       from "broadcast-common"
import Service, { type Subscription } from "./app-service.js"
import Log                           from "./app-log.js"
import { i18n }                      from "./app-i18n.js"
import * as NLP                      from "./app-nlp.js"

/*  the MQTT broker endpoint of the client  */
const brokerUrl = "wss://127.0.0.1:8443/pr/api/client/"

/*  the views of an event, one per working mode of the SPEC-UP User Personas,
    where the moderators split the chat, the Q&A, and the support by convention only  */
export type View = "attendee" | "moderator-chat" | "moderator-qa" | "moderator-support" | "presenter" | "manager"

/*  a message as a session sees it: the public form for an attendee, the
    full form for the operators  */
export type Message = API.MessagePublic &
    Partial<Pick<API.Message, "senderId" | "sentimentScore" | "presenterAnnotation" | "predecessorId">>

/*  a notice shown to the user  */
type Notice = { id: number, error: boolean, text: string }

/*  the parameters of the access URL of an event (SPEC-FR individual-url,
    personalized-url, automatic-url, resource-url)  */
type Route = { eventId: string | null, user: string | null, token: string | null, resource: string | null }

/*  the session roles of the views  */
const viewRole: Record<View, API.SessionRole> = {
    "attendee":          "attendee",
    "moderator-chat":    "moderator",
    "moderator-qa":      "moderator",
    "moderator-support": "moderator",
    "presenter":         "presenter",
    "manager":           "manager"
}

/*  the logger and the messaging layer of the client  */
const log = new Log("broadcast")
let service: Service | null = null
let subscriptions: Subscription[] = []
let heartbeat: ReturnType<typeof setInterval> | null = null
let noticeId = 0

/*  ==== STATE ============================================================  */

/*  parse the access URL of the location (SPEC-FR individual-url)  */
const parseRoute = (): Route => {
    const params = new URLSearchParams(globalThis.location.hash.replace(/^#\/?/, ""))
    return {
        eventId:  params.get("event"),
        user:     params.get("user"),
        token:    params.get("token"),
        resource: params.get("resource")
    }
}

/*  the initial language: the previous choice, else the one of the browser
    on first use (SPEC-FR language-switch)  */
const initialLanguage = (): API.Language => {
    const stored = localStorage.getItem("broadcast.language")
    if (stored === "de" || stored === "en")
        return stored
    return navigator.language.toLowerCase().startsWith("de") ? "de" : "en"
}

/*  the initial theme: the previous choice, else the one of the system  */
const initialTheme = (): "light" | "dark" => {
    const stored = localStorage.getItem("broadcast.theme")
    if (stored === "light" || stored === "dark")
        return stored
    return globalThis.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

/*  the reactive state of the client  */
export const state = reactive({
    online:     false,
    language:   initialLanguage(),
    theme:      initialTheme(),
    route:      parseRoute(),
    landing:    null as API.EventLanding | null,
    login:      null as API.Login | null,
    admin:      null as { username: string, password: string } | null,
    watchable:  false,
    anonymous:  false,
    entered:    false,
    view:       null as View | null,
    event:      null as (API.Event | API.EventPublic) | null,
    channels:   [] as API.Channel[],
    agenda:     [] as API.AgendaPoint[],
    tags:       [] as API.QuestionTag[],
    messages:   [] as Message[],
    users:      [] as API.User[],
    providers:  [] as API.Provider[],
    statistics: null as API.Statistics | null,
    events:     [] as API.Event[],
    channelId:  null as string | null,
    accepted:   false,
    notices:    [] as Notice[]
})

/*  apply the language and the theme, and remember them  */
watch(() => state.language, (language) => {
    i18n.global.locale.value = language
    document.documentElement.lang = language
    localStorage.setItem("broadcast.language", language)
}, { immediate: true })
watch(() => state.theme, (theme) => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem("broadcast.theme", theme)
}, { immediate: true })

/*  ==== HELPERS ==========================================================  */

/*  translate a message key  */
const t = (key: string, params: Record<string, unknown> = {}): string =>
    i18n.global.t(key, params)

/*  show a notice for a few seconds  */
export const notify = (text: string, error = false): void => {
    const id = ++noticeId
    state.notices.push({ id, error, text })
    setTimeout(() => {
        state.notices = state.notices.filter((notice) => notice.id !== id)
    }, error ? 8000 : 5000)
}

/*  explain a failure in the language of the user, where the expected
    refusals of the server get a calm, neutral wording (SPEC-LC tone)  */
const explain = (err: unknown): string => {
    const message = err instanceof Error ? err.message : String(err)
    const known: [ RegExp, string ][] = [
        [ /not authorized for this event/,           "error.notAuthorized" ],
        [ /invalid or already used token/,           "error.invalidToken" ],
        [ /expired token/,                           "error.expiredToken" ],
        [ /acceptance of the login information/,     "error.consentRequired" ],
        [ /session closed or expired/,               "error.sessionClosed" ],
        [ /changed concurrently/,                    "error.conflict" ],
        [ /no channel with an active resource/,      "error.notConfigured" ],
        [ /create on Message denied/,                "error.sendDenied" ],
        [ /denied/,                                  "error.denied" ],
        [ /timeout/,                                 "error.timeout" ],
        [ /internal server error/,                   "error.internal" ]
    ]
    const match = known.find(([ pattern ]) => pattern.test(message))
    return match === undefined ? message : t(match[1])
}

/*  run an action of the user, reporting its failure as a notice  */
export const run = async <T>(action: () => Promise<T>): Promise<T | undefined> => {
    try {
        return await action()
    }
    catch (err: unknown) {
        log.write("warning", `action failed: ${err instanceof Error ? err.message : String(err)}`)
        notify(explain(err), true)
        return undefined
    }
}

/*  call a service of the server  */
const call = <K extends keyof API.Services>(name: K, ...params: Parameters<API.Services[K]>): Promise<ReturnType<API.Services[K]>> => {
    if (service === null)
        throw new Error("not connected")
    return service.call(name, ...params)
}

/*  whether an event carries its full configuration, as the operators read it  */
export const full = (event: API.Event | API.EventPublic | null): event is API.Event =>
    event !== null && "accessEmailPattern" in event

/*  the views a login or the administrator may use  */
export const views = (): View[] => {
    if (state.admin !== null || state.login?.roles.includes("administrator") === true)
        return [ "attendee", "moderator-chat", "moderator-qa", "moderator-support", "presenter", "manager" ]
    const roles = state.login?.roles ?? []
    const result: View[] = []
    if (roles.includes("attendee"))
        result.push("attendee")
    if (roles.includes("moderator"))
        result.push("moderator-chat", "moderator-qa", "moderator-support")
    if (roles.includes("presenter"))
        result.push("presenter")
    if (roles.includes("manager"))
        result.push("manager")
    return result
}

/*  the session role the current view acts in  */
export const role = (): API.SessionRole => {
    if (state.admin !== null || state.login?.roles.includes("administrator") === true)
        return "administrator"
    if (state.view === null)
        throw new Error("no view selected")
    return viewRole[state.view]
}

/*  the credential of the calls of the current view  */
export const credential = (): API.Credential => {
    if (state.login !== null)
        return { session: state.login.sessionId, role: role() }
    if (state.admin !== null)
        return state.admin
    throw new Error("not logged in")
}

/*  the channel the user watches: the one chosen locally while it exists,
    else the default one of the event (SPEC-DR single-channel,
    initial-channel, client-channel)  */
export const watchedChannel = (): API.Channel | undefined =>
    state.channels.find((channel) => channel.channelId === state.channelId) ??
    state.channels.find((channel) => channel.default)

/*  the resource the user plays: the one named by the access URL (SPEC-FR
    resource-url), else the active one of the watched channel  */
export const playedResource = (): API.Resource | undefined => {
    const named = state.channels.flatMap((channel) => channel.resources)
        .find((resource) => resource.resourceId === state.route.resource)
    return named ?? watchedChannel()?.resources.find((resource) => resource.active)
}

/*  the forwarded questions in the order of their predecessor chain, the
    unordered ones by their creation time (SPEC-DM Message.predecessor)  */
export const ordered = (messages: Message[]): Message[] => {
    const ids    = new Set(messages.map((m) => m.messageId))
    const byTime = (a: Message, b: Message) => a.timestamp.localeCompare(b.timestamp)
    const after  = (id: string | null) => messages
        .filter((m) => (m.predecessorId ?? null) === id || (id === null && !ids.has(m.predecessorId ?? "")))
        .toSorted(byTime)
    const result: Message[] = []
    const visit = (list: Message[]) => {
        for (const message of list) {
            if (result.includes(message))
                continue
            result.push(message)
            visit(after(message.messageId))
        }
    }
    visit(after(null))
    return result
}

/*  ==== PUSHED CHANGES ===================================================  */

/*  insert or replace a message, keeping the like and the authorship of the
    session a pushed message does not carry, ordered by creation time  */
const upsert = (message: Message): void => {
    const index    = state.messages.findIndex((m) => m.messageId === message.messageId)
    const previous = index === -1 ? undefined : state.messages[index]
    const merged   = { ...message, liked: message.liked ?? previous?.liked ?? false, own: message.own ?? previous?.own ?? false }
    if (index === -1) {
        const at = state.messages.findIndex((m) => m.timestamp > merged.timestamp)
        state.messages.splice(at === -1 ? state.messages.length : at, 0, merged)
    }
    else
        state.messages.splice(index, 1, merged)
}

/*  remove a message no longer visible to the session  */
const forget = (messageId: string): void => {
    state.messages = state.messages.filter((m) => m.messageId !== messageId)
}

/*  re-read a message after a notice, forgetting it once it is no longer readable  */
const refreshMessage = async (messageId: string): Promise<void> => {
    try {
        upsert(await call("message/read", credential(), messageId))
    }
    catch {
        forget(messageId)
    }
}

/*  take over changed channels, where a resource pinned by the access URL
    which loses its activation hands over to the new active resource of its
    channel, so a provider switch reaches every attendee (SPEC-FR
    provider-switch), while a pinned inactive fallback stays played  */
const takeChannels = (channels: API.Channel[]): void => {
    const pinned   = state.route.resource
    const active   = (list: API.Channel[]) => list.flatMap((c) => c.resources).find((r) => r.resourceId === pinned)?.active
    const switched = pinned !== null && active(state.channels) === true && active(channels) !== true
    state.channels = channels
    if (switched) {
        const channelId = channels.find((c) => c.resources.some((r) => r.resourceId === pinned))?.channelId
        state.route.resource = null
        if (channelId !== undefined)
            selectChannel(channelId)
    }
}

/*  apply a change pushed to every attendee: the operators only take over
    the event and the agenda from it, as they re-read everything else
    in its full form on the notices of the operator topic, while an
    anonymous visitor takes over no tags and messages, as it only watches
    (SPEC-DR anonymous-viewing)  */
const onPublic = (change: API.PublicChange): void => {
    const attendee = state.view === "attendee" && !state.anonymous
    switch (change.kind) {
        case "event":
            if (state.event !== null)
                Object.assign(state.event, change.event)
            /*  the finish deletes every session of the event, the ones of the
                retained managers included, which log in anew for the export  */
            if (change.event.state === "finished" && state.login !== null) {
                notify(t("notice.eventFinished"))
                closeSession()
            }
            break
        case "agenda":
            state.agenda = change.agenda
            break
        case "tags":
            if (attendee)
                state.tags = change.tags
            break
        case "channels":
            if (state.view === "attendee")
                takeChannels(change.channels)
            break
        case "message":
            if (attendee)
                upsert(change.message)
            break
        case "message-revoked":
            if (attendee)
                forget(change.messageId)
            break
        default:
            break
    }
}

/*  apply a notice of the operator topic or of the session topic by re-reading
    the changed data through an authorized call  */
const onNotice = (notice: API.Notice): void => {
    const eventId = state.route.eventId
    if (eventId === null)
        return
    const reread = async () => {
        switch (notice.kind) {
            case "message":
                if (notice.id !== undefined)
                    await refreshMessage(notice.id)
                break
            case "event":
                state.event = await call("event/read", credential(), eventId)
                break
            case "agenda":
                state.agenda = await call("agenda/list", credential(), eventId)
                break
            case "tags":
                state.tags = await call("tag/list", credential(), eventId)
                break
            case "channels":
                takeChannels(await call("channel/list", credential(), eventId))
                break
            case "users":
                if (state.view === "manager")
                    state.users = await call("user/list", credential(), eventId)
                break
            case "statistics":
                if (state.view === "manager")
                    state.statistics = await call("stats/read", credential(), eventId)
                break
            case "session":
                notify(t("notice.sessionClosed"))
                closeSession()
                break
            default:
                break
        }
    }
    reread().catch((err: unknown) => {
        log.write("warning", `failed to apply notice "${notice.kind}": ${err instanceof Error ? err.message : String(err)}`)
    })
}

/*  ==== LIFECYCLE ========================================================  */

/*  the key of the remembered session of an event  */
const sessionKey = (eventId: string) => `broadcast.session.${eventId}`

/*  the key of the remembered administrator login, which, as the
    administrator calls the services with its configured credentials and no
    session (SPEC-ID AdminCredential), is kept for the browser tab only,
    like the sessions of the events  */
const adminKey = "broadcast.admin"

/*  set or clear the administrator login and remember it for the browser tab  */
const setAdmin = (admin: { username: string, password: string } | null): void => {
    state.admin = admin
    if (admin === null)
        sessionStorage.removeItem(adminKey)
    else
        sessionStorage.setItem(adminKey, JSON.stringify(admin))
}

/*  the viewer information of this client with its watched channel, which
    only the client keeps (SPEC-FR user-stats, SPEC-DR client-channel)  */
const viewer = (): API.Viewer => {
    const ua = navigator.userAgent
    const browserType =
        /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" :
            /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Other"
    const deviceType =
        /Mobi/.test(ua) ? "mobile" : /Tablet|iPad/.test(ua) ? "tablet" : "desktop"
    const channel = watchedChannel()
    return {
        browserType, deviceType, viewportWidth: window.innerWidth, viewportHeight: window.innerHeight,
        ...(channel === undefined ? {} : { channelId: channel.channelId })
    }
}

/*  leave the current event, cancelling its subscriptions and its reports  */
const leave = async (): Promise<void> => {
    for (const subscription of subscriptions)
        await subscription.destroy()
    subscriptions = []
    if (heartbeat !== null) {
        clearInterval(heartbeat)
        heartbeat = null
    }
    state.entered    = false
    state.anonymous  = false
    state.event      = null
    state.channels   = []
    state.agenda     = []
    state.tags       = []
    state.messages   = []
    state.users      = []
    state.statistics = null
    state.channelId  = null
}

/*  forget the session of the current event locally, e.g. once it was
    closed by a newer login (SPEC-DR single-session)  */
const closeSession = (): void => {
    if (state.route.eventId !== null)
        sessionStorage.removeItem(sessionKey(state.route.eventId))
    state.login = null
    state.view  = null
    leave().catch(() => {})
}

/*  load the data of the current event the current view shows, where an
    anonymous visitor reads the event and its channels only
    (SPEC-AM attendee-watch-anonymously)  */
const reload = async (): Promise<void> => {
    const eventId = state.route.eventId!
    if (state.anonymous) {
        state.event    = await call("event/read",   null, eventId)
        state.channels = await call("channel/list", null, eventId)
        return
    }
    const cred    = credential()
    state.event    = await call("event/read",   cred, eventId)
    state.channels = await call("channel/list", cred, eventId)
    state.agenda   = await call("agenda/list",  cred, eventId)
    state.tags     = await call("tag/list",     cred, eventId)
    state.messages = []
    for (const message of await call("message/list", cred, eventId))
        upsert(message)
    if (state.view === "manager") {
        state.users      = await call("user/list", cred, eventId)
        state.providers  = await call("provider/list", cred)
        state.statistics = await call("stats/read", cred, eventId)
    }
    state.accepted = sessionStorage.getItem(`broadcast.accepted.${eventId}`) === "true"
}

/*  enter the current event in the current view: subscribe to its topics,
    load its data, and report the viewer information periodically  */
const enter = async (): Promise<void> => {
    const eventId = state.route.eventId!
    await reload()
    subscriptions.push(await service!.onPublic(eventId, onPublic))
    if (views().some((view) => view !== "attendee"))
        subscriptions.push(await service!.onOperator(eventId, onNotice))
    if (state.login !== null)
        subscriptions.push(await service!.onSession(eventId, state.login.sessionId, onNotice))
    if (state.login !== null || state.anonymous) {
        const report = () => {
            const reported = state.anonymous ?
                call("stats/viewer", null, viewer(), eventId) :
                call("stats/viewer", credential(), viewer())
            reported.catch((err: unknown) => {
                log.write("warning", `failed to report viewer information: ${err instanceof Error ? err.message : String(err)}`)
            })
        }
        report()
        heartbeat = setInterval(report, API.viewerInterval)
    }
    state.entered = true
}

/*  the view a login starts in: the one of its most operating role  */
const defaultView = (): View => {
    const available = views()
    for (const view of [ "manager", "moderator-qa", "presenter", "attendee" ] as View[])
        if (available.includes(view))
            return view
    throw new Error("no view available")
}

/*  follow the access URL of the location: show the landing page of the
    event, resume its remembered session, or log in automatically with the
    token of an automatic-access URL (SPEC-UC authenticate-auto)  */
const navigate = async (): Promise<void> => {
    await leave()
    state.route     = parseRoute()
    state.landing   = null
    state.login     = null
    state.view      = null
    state.watchable = false
    const eventId   = state.route.eventId
    if (eventId === null) {
        if (state.admin !== null) {
            /*  forget a remembered administrator login the server no longer accepts  */
            state.events = await call("event/list", state.admin).catch((err: unknown) => {
                setAdmin(null)
                throw err
            })
        }
        return
    }
    state.landing = await call("auth/landing", eventId)

    /*  probe whether the event admits watching without any login, as the
        landing information does not tell (SPEC-DR anonymous-viewing)  */
    state.watchable = await call("event/read", null, eventId).then(() => true).catch(() => false)
    const stored  = sessionStorage.getItem(sessionKey(eventId))
    if (stored !== null) {
        state.login = JSON.parse(stored) as API.Login
        state.view  = defaultView()
        try {
            await enter()
            return
        }
        catch {
            closeSession()
        }
    }
    if (state.admin !== null) {
        state.view = "manager"
        await enter()
    }
    /*  fall back to the regular login once the embedded token fails  */
    else if (state.route.user !== null && state.route.token !== null && !state.landing.loginInfoToBeAccepted
        && !await login(state.route.user, state.route.token, false))
        state.route.token = null
}

/*  connect to the server and follow the access URL  */
export const init = async (): Promise<void> => {
    service = new Service(log, brokerUrl, (online) => {
        /*  re-read the event after a reconnect, as the changes pushed in
            between are lost (SPEC-IC live-reactivity)  */
        const reconnected = online && !state.online && state.entered
        state.online = online
        if (reconnected)
            run(reload).catch(() => {})
    })
    await run(() => service!.connect())
    globalThis.addEventListener("hashchange", () => { run(navigate).catch(() => {}) })

    /*  resume the administrator login of this browser tab after a reload  */
    const admin = sessionStorage.getItem(adminKey)
    if (admin !== null)
        state.admin = JSON.parse(admin) as { username: string, password: string }
    await run(navigate)
}

/*  ==== LOGIN ============================================================  */

/*  request the login challenge for an email (SPEC-UC authenticate-token)  */
export const challenge = async (email: string): Promise<boolean> =>
    await run(async () => {
        await call("auth/challenge", state.route.eventId!, email)
        return true
    }) ?? false

/*  exchange a token for a session and enter the event  */
export const login = async (email: string, token: string, consent: boolean): Promise<boolean> =>
    await run(async () => {
        const eventId = state.route.eventId!
        state.login = await call("auth/login", eventId, email, token, consent)
        sessionStorage.setItem(sessionKey(eventId), JSON.stringify(state.login))
        state.view  = defaultView()
        await enter()
        return true
    }) ?? false

/*  watch the stream of the event without any login, where the event allows
    it, sending, liking, and editing no message (SPEC-DR anonymous-viewing)  */
export const watchAnonymously = async (): Promise<boolean> =>
    await run(async () => {
        state.anonymous = true
        state.view      = "attendee"
        try {
            await enter()
        }
        catch (err: unknown) {
            state.anonymous = false
            state.view      = null
            throw err
        }
        return true
    }) ?? false

/*  log in as the configured administrator, which needs no event (SPEC-ID adminUsername)  */
export const adminLogin = async (username: string, password: string): Promise<boolean> =>
    await run(async () => {
        const admin = { username, password }
        state.events = await call("event/list", admin)
        setAdmin(admin)
        return true
    }) ?? false

/*  log out of the current event, or out of the administrator account  */
export const logout = async (): Promise<void> => {
    await run(async () => {
        if (state.login !== null)
            await call("auth/logout", credential())
        setAdmin(null)
        closeSession()
        await navigate()
    })
}

/*  switch the view of the current event  */
export const switchView = async (view: View): Promise<void> => {
    state.view = view
    await run(reload)
}

/*  accept the interaction information of the event (SPEC-DP consent-gate)  */
export const acceptInteraction = (): void => {
    state.accepted = true
    sessionStorage.setItem(`broadcast.accepted.${state.route.eventId}`, "true")
}

/*  select the resource the attendee plays, remembered in the access URL so
    a reload returns to it (SPEC-FR resource-url)  */
export const selectChannel = (channelId: string): void => {
    state.channelId = channelId
    state.route.resource = null
    const params = new URLSearchParams(globalThis.location.hash.replace(/^#\/?/, ""))
    params.delete("resource")
    const resource = playedResource()
    if (resource !== undefined)
        params.set("resource", resource.resourceId)
    globalThis.history.replaceState(null, "", `#/${params.toString()}`)
}

/*  ==== MESSAGES =========================================================  */

/*  send a message, checking its sentiment on the client where the event
    so configures (SPEC-FR client-sentiment) and its throttling limit,
    and identifying its language for the translation (SPEC-TS client-langid)  */
export const send = async (type: API.MessageType, text: string,
    questionTags: string[] = [], replyToId: string | null = null, senderName?: string): Promise<boolean> =>
    await run(async () => {
        const event    = state.event!
        const content  = text.trim()
        const language = NLP.language(content, state.language)
        if (state.view === "attendee" && event.sentimentSenderAnalysis
            && NLP.sentiment(content, language) < NLP.sentimentThreshold) {
            if (event.sentimentSenderAutoPrevent) {
                notify(t("notice.improperPrevented"), true)
                return false
            }
            notify(t("notice.improperWarning"))
        }
        const limit = type === "Chat" ? event.chatThrottling : type === "Question" ? event.questionsThrottling : null
        const since = new Date(Date.now() - 60 * 1000).toISOString()
        if (state.view === "attendee" && limit !== null
            && state.messages.filter((m) => m.own === true && m.type === type && m.timestamp > since).length >= limit) {
            notify(t("notice.throttled"), true)
            return false
        }
        const draft: API.MessageDraft = {
            eventId: event.eventId, type, originalLanguage: language,
            ...(replyToId === null ? {} : { replyToId }),
            ...(senderName === undefined ? {} : { senderName })
        }
        upsert(await call("message/create", credential(), draft, content, questionTags))
        return true
    }) ?? false

/*  update the client-settable attributes of a message  */
const update = async (message: Message, changes: Partial<API.Message>): Promise<void> => {
    await run(async () => {
        upsert(await call("message/update", credential(), { ...message, ...changes } as API.Message))
    })
}

/*  edit the original text of an own message  */
export const edit = async (message: Message, text: string): Promise<void> => {
    const texts = message.texts.map((entry) =>
        entry.language === message.originalLanguage ? { ...entry, text } : entry)
    await update(message, { texts })
}

/*  delete an own message, leaving a placeholder (SPEC-FR deleted-placeholder)  */
export const remove = async (message: Message): Promise<void> => {
    await run(async () => {
        upsert(await call("message/delete", credential(), message as API.Message))
    })
}

/*  like a message of another attendee or revoke the like again  */
export const like = async (message: Message, liked: boolean): Promise<void> => {
    await run(async () => {
        upsert(await call("message/like", credential(), message.messageId, liked))
    })
}

/*  trigger a transition of the moderation or presentation lifecycle  */
export const transition = async (message: Message, operation: API.MessageTransition): Promise<void> => {
    await run(async () => {
        upsert(await call("message/transition", credential(), message as API.Message, operation))
    })
}

/*  attach the hint for the presenter to a forwarded question  */
export const annotate = async (message: Message, presenterAnnotation: string): Promise<void> => {
    await update(message, { presenterAnnotation })
}

/*  replace the question tags of a message  */
export const retag = async (message: Message, questionTags: string[]): Promise<void> => {
    await update(message, { questionTags })
}

/*  move a chat message to the support lane (SPEC-AM moderator-move-support)  */
export const moveToSupport = async (message: Message): Promise<void> => {
    await update(message, { type: "Support" })
}

/*  move a forwarded question one position up or down in the order of the
    presenter by rewriting the predecessor chain (SPEC-FR sort-filter)  */
export const reorder = async (message: Message, delta: -1 | 1): Promise<void> => {
    const list  = ordered(state.messages.filter((m) => m.type === "Question" && m.state === "forwarded"))
    const index = list.findIndex((m) => m.messageId === message.messageId)
    const other = index + delta
    if (index === -1 || other < 0 || other >= list.length)
        return
    list.splice(index, 1)
    list.splice(other, 0, message)
    for (const [ i, item ] of list.entries()) {
        const predecessorId = i === 0 ? null : list[i - 1].messageId
        if ((item.predecessorId ?? null) !== predecessorId)
            await update(state.messages.find((m) => m.messageId === item.messageId)!, { predecessorId })
    }
}

/*  ==== EVENT ============================================================  */

/*  update settings of the event  */
export const updateEvent = async (changes: Partial<API.Event>): Promise<boolean> =>
    await run(async () => {
        state.event = await call("event/update", credential(), { ...(state.event as API.Event), ...changes })
        return true
    }) ?? false

/*  trigger a transition of the event lifecycle  */
export const transitionEvent = async (operation: API.EventTransition): Promise<void> => {
    await run(async () => {
        state.event = await call("event/transition", credential(), state.event as API.Event, operation)
    })
}

/*  delete the event entirely  */
export const deleteEvent = async (): Promise<void> => {
    await run(async () => {
        await call("event/delete", credential(), state.event as API.Event)
        closeSession()
        globalThis.location.hash = "#/"
    })
}

/*  ==== CONFIGURATION ====================================================  */

/*  perform a change of the configuration and re-read what it touched  */
const configure = async (action: (cred: API.Credential) => Promise<unknown>, reread: () => Promise<void>): Promise<boolean> =>
    await run(async () => {
        await action(credential())
        await reread()
        return true
    }) ?? false

const rereadChannels = async () => { state.channels = await call("channel/list", credential(), state.route.eventId!) }
const rereadAgenda   = async () => { state.agenda   = await call("agenda/list",  credential(), state.route.eventId!) }
const rereadTags     = async () => { state.tags     = await call("tag/list",     credential(), state.route.eventId!) }
const rereadUsers    = async () => { state.users    = await call("user/list",    credential(), state.route.eventId!) }

export const config = {
    createChannel:  (draft: API.ChannelDraft) => configure((c) => call("channel/create", c, draft), rereadChannels),
    updateChannel:  (channel: API.Channel)    => configure((c) => call("channel/update", c, channel), rereadChannels),
    deleteChannel:  (channel: API.Channel)    => configure((c) => call("channel/delete", c, channel), rereadChannels),
    createResource: (draft: API.ResourceDraft) => configure((c) => call("resource/create", c, draft), rereadChannels),
    updateResource: (resource: API.Resource)  => configure((c) => call("resource/update", c, resource), rereadChannels),
    deleteResource: (resource: API.Resource)  => configure((c) => call("resource/delete", c, resource), rereadChannels),
    saveParam:      (resource: API.Resource, key: string, value: string) => {
        const param = resource.params.find((p) => p.key === key)
        return configure((c) => param === undefined ?
            call("param/create", c, { resourceId: resource.resourceId, providerId: resource.providerId, key, value }) :
            call("param/update", c, { ...param, value }), rereadChannels)
    },
    createAgenda:   (draft: API.AgendaPointDraft) => configure((c) => call("agenda/create", c, draft), rereadAgenda),
    updateAgenda:   (point: API.AgendaPoint)      => configure((c) => call("agenda/update", c, point), rereadAgenda),
    deleteAgenda:   (point: API.AgendaPoint)      => configure((c) => call("agenda/delete", c, point), rereadAgenda),
    createTag:      (draft: API.QuestionTagDraft) => configure((c) => call("tag/create", c, draft), rereadTags),
    updateTag:      (tag: API.QuestionTag)        => configure((c) => call("tag/update", c, tag), rereadTags),
    deleteTag:      (tag: API.QuestionTag)        => configure((c) => call("tag/delete", c, tag), rereadTags),
    createUser:     (draft: API.UserDraft)        => configure((c) => call("user/create", c, draft), rereadUsers),
    updateUser:     (user: API.User)              => configure((c) => call("user/update", c, user), rereadUsers),
    deleteUser:     (user: API.User)              => configure((c) => call("user/delete", c, user), rereadUsers),
    grantRole:      (draft: API.RoleDraft)        => configure((c) => call("role/create", c, draft), rereadUsers),
    revokeRole:     (role: API.Role)              => configure((c) => call("role/delete", c, role), rereadUsers)
}

/*  import the attendees of the sheet of the Event Registration System  */
export const importAttendees = async (attendees: API.Attendee[]): Promise<API.Access[] | undefined> =>
    await run(async () => {
        const access = await call("token/import", credential(), state.route.eventId!, attendees)
        await rereadUsers()
        return access
    })

/*  export the attendee inputs of the finished event  */
export const exportMessages = async (): Promise<API.MessageExport[] | undefined> =>
    await run(() => call("message/export", credential(), state.route.eventId!))

/*  export the portable event (SPEC-FR event-portability)  */
export const exportEvent = async (): Promise<string | undefined> =>
    await run(() => call("event/export", credential(), state.route.eventId!))

/*  re-read the statistics of the event  */
export const loadStatistics = async (): Promise<void> => {
    await run(async () => { state.statistics = await call("stats/read", credential(), state.route.eventId!) })
}

/*  ==== ADMINISTRATION ===================================================  */

/*  create an event as the administrator  */
export const createEvent = async (draft: API.EventDraft): Promise<API.Event | undefined> =>
    await run(async () => {
        const event = await call("event/create", credential(), draft)
        state.events = await call("event/list", credential())
        return event
    })

/*  import a portable event as the administrator  */
export const importEvent = async (yaml: string): Promise<void> => {
    await run(async () => {
        await call("event/import", credential(), yaml)
        state.events = await call("event/list", credential())
    })
}

