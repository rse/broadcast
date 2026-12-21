/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import crypto                        from "node:crypto"
import { API }                       from "broadcast-common"
import Log                           from "./app-log.js"
import Mail                          from "./app-mail.js"
import type DB                       from "./app-db-dao.js"
import type { Graph, User, Event, Role, RoleType } from "./app-db-types.js"
import { admits, type Session }      from "./app-db-auth.js"

/*  the session roles of the role types (SPEC-DM Role.type)  */
const sessionRoles: Record<RoleType, API.SessionRole> = {
    Attendee:      "attendee",
    Moderator:     "moderator",
    Presenter:     "presenter",
    Manager:       "manager",
    Administrator: "administrator"
}

/*  the error raised when a caller cannot prove the identity or the role it
    claims, distinct from the AuthorizationError of a denied operation  */
export class AuthenticationError extends Error {
    constructor (message: string, options?: ErrorOptions) {
        super(message, options)
        this.name = "AuthenticationError"
    }
}

/*  the session roles a user may act in: the administrator acts as such
    only, every other user of an event as an attendee plus its granted roles  */
const rolesOf = (user: Graph<User>): API.SessionRole[] => {
    if (user.roles === undefined)
        throw new Error(`roles of User "${user.userId}" not loaded`)
    const types = user.roles.map((role: Role) => role.type)
    if (types.includes("Administrator"))
        return [ "administrator" ]
    const roles = new Set<API.SessionRole>([ "attendee" ])
    for (const type of types)
        roles.add(sessionRoles[type])
    return [ ...roles ]
}

/*  a would-be user of an event, not stored: the nil UUID keeps every query
    on its id valid while matching no stored row  */
export const stranger = (eventId: string, email = ""): User =>
    ({ userId: "00000000-0000-0000-0000-000000000000", version: 0, eventId, email, firstname: "", lastname: "" })

/*  compare two secrets in constant time  */
const same = (a: string, b: string): boolean => {
    const hash = (s: string) => crypto.createHash("sha256").update(s).digest()
    return crypto.timingSafeEqual(hash(a), hash(b))
}

/*  the authentication module (SPEC-FV auth): issues and mails the one-time
    authorization tokens of the login challenge, exchanges them for a
    session token while closing the prior session (SPEC-DR single-session),
    and resolves the credential of every call into the session it acts in.
    It realizes SPEC-RV login, where the steps of the attendee run under the
    attendee session (SPEC-AM attendee-prove-email) and the system steps
    under the administrator session (see "app-db-dao.ts").  */
export default class Auth {
    private admin: User | null = null

    constructor (
        private log:      Log,
        private db:       DB,
        private mail:     Mail,
        private username: string,
        private password: string
    ) {}

    /*  load the administrator user the system session acts as  */
    async connect (): Promise<void> {
        this.admin = await this.db.user.readAdministrator()
    }

    /*  the system session: as SPEC-AM knows no system role, the system-driven
        operations of the service run under the administrator session  */
    system (): Session {
        if (this.admin === null)
            throw new Error("authentication module not connected")
        return { role: "administrator", user: this.admin }
    }

    /*  internal helper: the user of an email within an event: the
        administrator outside any event for the configured administrator
        email (SPEC-DR administrator-access), else the user of the event  */
    private async userOf (eventId: string, email: string): Promise<Graph<User> | undefined> {
        const administrator = email === API.normalizeEmail(this.username)
        return this.db.user.readByEmail(this.system(), administrator ? null : eventId, email)
    }

    /*  internal helper: whether a user may enter an event in its current
        state in any of its session roles (SPEC-AM *-enter-event)  */
    private async enterable (user: Graph<User>, event: Event): Promise<boolean> {
        for (const role of rolesOf(user))
            if (await this.db.permitted({ role, user }, "read", "Event", event))
                return true
        return false
    }

    /*  internal helper: the event of an id  */
    private async eventOf (eventId: string): Promise<Event> {
        const event = await this.db.event.read(this.system(), eventId)
        if (event === undefined)
            throw new AuthenticationError(`unknown event "${eventId}"`)
        return event
    }

    /*  issue and mail the authorization token of a login challenge to an
        email granted access to an event (SPEC-UC authenticate-token), where
        an email the event admits beyond its access list by its access email
        pattern joins the access list (SPEC-DR access-grant, no-accounts),
        and an email granted no access receives no token at all (SPEC-UC
        authenticate-denied)  */
    async challenge (eventId: string, address: string): Promise<void> {
        const system = this.system()
        const email  = API.normalizeEmail(address)
        const event  = await this.eventOf(eventId)

        /*  resolve the user, letting an admitted email join the access list,
            provided the would-be user may enter the event as an attendee in
            its current state before it is stored (SPEC-AM attendee-enter-event)  */
        let user = await this.userOf(eventId, email)
        if (user === undefined && admits(event, email)
            && await this.db.permitted({ role: "attendee", user: stranger(eventId, email) }, "read", "Event", event)) {
            const created = await this.db.user.create(system, { eventId, email })
            user = { ...created, roles: [] }
        }
        if (user === undefined || !(await this.enterable(user, event))) {
            this.log.write("info", `auth: login challenge for event "${eventId}" denied (email not granted access)`)
            this.log.write("debug", `auth: denied email: ${email}`)
            throw new AuthenticationError("email not authorized for this event")
        }

        /*  issue the token, valid for the minutes the event configures (SPEC-DR token-format)  */
        const minutes = event.authTokenValidity
        const token = await this.db.authorizationToken.create(system,
            { userId: user.userId, eventId, validUntil: new Date(Date.now() + minutes * 60 * 1000) })

        /*  mail the token, then mark it sent on behalf of the user proving the address  */
        const [ subject, text ] = event.language === "de" ?
            [ `Ihr Zugangscode für "${event.title}"`,
                `Ihr Zugangscode lautet: ${token.token}\nEr ist ${minutes} Minuten gültig.` ] :
            [ `Your access code for "${event.title}"`,
                `Your access code is: ${token.token}\nIt is valid for ${minutes} minutes.` ]
        await this.mail.send(email, subject, text)
        const role = rolesOf(user).includes("administrator") ? "administrator" : "attendee"
        await this.db.authorizationToken.send({ role, user }, token)
        this.log.write("info", `auth: login token for user "${user.userId}" of event "${eventId}" sent`)
    }

    /*  exchange the token of a login challenge, or the pre-generated token of
        an automatic-access URL, for a session token (SPEC-UC
        authenticate-token, authenticate-auto), where a failed attempt spends
        the outstanding tokens of the challenge (SPEC-SM consume) and any
        prior session of the user is closed (SPEC-DR single-session), whose
        ids are returned for notifying their clients  */
    async login (eventId: string, address: string, value: string, consent: boolean): Promise<{ login: API.Login, closed: string[] }> {
        const system = this.system()
        const email  = API.normalizeEmail(address)
        const event  = await this.eventOf(eventId)

        /*  resolve the user, who has to be able to enter the event  */
        const user = await this.userOf(eventId, email)
        if (user === undefined || !(await this.enterable(user, event))) {
            this.log.write("info", `auth: login to event "${eventId}" denied (email not granted access)`)
            throw new AuthenticationError("email not authorized for this event")
        }
        const roles   = rolesOf(user)
        const session = { role: roles.includes("administrator") ? "administrator" : "attendee", user } satisfies Session

        /*  require the consent the event demands (SPEC-FR user-consent)  */
        if (event.loginInfoToBeAccepted && !consent)
            throw new AuthenticationError("acceptance of the login information required")

        /*  find the token among the tokens of the user for the event  */
        const tokens = await this.db.authorizationToken.list(system, eventId, user.userId)
        const token  = tokens.find((t) => t.token === value.trim() && t.state !== "used")
        if (token === undefined) {
            /*  spend the outstanding, unexpired tokens of the challenge  */
            for (const t of tokens)
                if (t.state === "sent" && (t.validUntil === null || t.validUntil.getTime() >= Date.now()))
                    await this.db.authorizationToken.consume(session, t)
            this.log.write("info", `auth: login of user "${user.userId}" to event "${eventId}" failed (invalid token)`)
            throw new AuthenticationError("invalid or already used token")
        }

        /*  spend the token, refusing an expired one  */
        try {
            await this.db.authorizationToken.consume(session, token)
        }
        catch (err: unknown) {
            this.log.write("info", `auth: login of user "${user.userId}" to event "${eventId}" failed (${err instanceof Error ? err.message : String(err)})`)
            throw new AuthenticationError("expired token", { cause: err })
        }

        /*  close any prior session and open a new one  */
        const prior = await this.db.sessionToken.list(system, eventId, user.userId)
        const fresh = await this.db.sessionToken.create(system, { userId: user.userId, eventId })
        this.log.write("info", `auth: login of user "${user.userId}" to event "${eventId}" succeeded`)
        return {
            login:  { sessionId: fresh.sessionId, userId: user.userId, roles },
            closed: prior.map((s) => s.sessionId)
        }
    }

    /*  terminate the session of a credential  */
    async logout (cred: API.Credential): Promise<void> {
        if (!("session" in cred))
            return
        const system = this.system()
        const token  = await this.db.sessionToken.read(system, cred.session)
        if (token !== undefined)
            await this.db.sessionToken.delete(system, token)
    }

    /*  resolve the credential of a call into the session it acts in: the
        configured administrator account (SPEC-ID adminUsername,
        adminPassword), or an open session token of the login, re-checked on
        every call (SPEC-FR authentication), whose user holds the claimed role  */
    async resolve (cred: API.Credential): Promise<Session> {
        if ("username" in cred) {
            if (!(same(cred.username, this.username) && same(cred.password, this.password)))
                throw new AuthenticationError("invalid administrator credentials")
            return this.system()
        }
        const token = await this.db.sessionToken.read(this.system(), cred.session)
        if (token === undefined)
            throw new AuthenticationError("session closed or expired")
        if (token.user === undefined)
            throw new Error(`user of SessionToken "${token.sessionId}" not loaded`)
        if (!rolesOf(token.user).includes(cred.role))
            throw new AuthenticationError(`session cannot act in role "${cred.role}"`)
        return { role: cred.role, user: token.user }
    }

    /*  resolve an anonymous visitor of an event without any credential into
        its session, which the event has to admit by its anonymous access in
        its current state, re-checked on every call (SPEC-DR anonymous-viewing,
        SPEC-AM attendee-watch-anonymously)  */
    async visitor (eventId: string): Promise<Session> {
        const event   = await this.eventOf(eventId)
        const session = { role: "attendee", user: null, eventId } satisfies Session
        if (!(await this.db.permitted(session, "read", "Event", event)))
            throw new AuthenticationError("event not open to anonymous viewers")
        return session
    }

    /*  the open sessions of a user within an event, for notifying their clients  */
    async sessionsOf (eventId: string, userId: string): Promise<string[]> {
        const tokens = await this.db.sessionToken.list(this.system(), eventId, userId)
        return tokens.map((token) => token.sessionId)
    }
}

