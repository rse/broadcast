/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

/*  The client/server contract (SPEC-AT shared-contracts, SPEC-AP shared-kernel):
    the wire types of the SPEC-DM entities (timestamps as ISO-8601 strings,
    n:m relations as id lists), the services the server provides, and the
    per-event topics it pushes live changes on. The server and the client
    wrap the plain function types into their MQTT+ endpoint brands, so this
    module depends on neither of them.  */

/*  ==== ENUMERATIONS (SPEC-DM "enum(...)" attributes) ====================  */

export type EventState    = "planning" | "published" | "running" | "finished"
export type NameDisplay   = "full" | "firstname" | "anonymous"
export type AlertState    = "raised" | "unraised"
export type RoleType      = "Manager" | "Moderator" | "Presenter" | "Attendee" | "Administrator"
export type MessageType   = "Chat" | "Support" | "Question"
export type MessageState  = "pending" | "accepted" | "rejected" | "forwarded" | "answered" | "suspended"
export type MessageEdited = "none" | "significant" | "deleted"
export type TokenState    = "issued" | "sent" | "used"

/*  the role of the SPEC-UP User Personas a session acts in  */
export type SessionRole   = "attendee" | "moderator" | "presenter" | "manager" | "administrator"

/*  the SPEC-SM transitions a client triggers explicitly  */
export type EventTransition   = "publish" | "start" | "finish"
export type MessageTransition = "accept" | "reject" | "forward" | "answer" | "suspend"

/*  the languages of the events, the texts, and their translations (SPEC-SP two-languages)  */
export const languages = [ "de", "en" ] as const
export type Language   = (typeof languages)[number]

/*  the interval (in milliseconds) in which a client reports its viewer
    information, which the statistics count as an active connection  */
export const viewerInterval = 5 * 60 * 1000

/*  ==== ENTITIES (wire types of SPEC-DM) =================================  */

export type Event = {
    eventId:                      string
    version:                      number
    title:                        string
    description:                  string
    language:                     Language
    begin:                        string
    end:                          string
    state:                        EventState
    loginInfo:                    string
    loginInfoToBeAccepted:        boolean
    interactionInfo:              string
    interactionInfoToBeAccepted:  boolean
    allowAccessAnonymous:         boolean
    accessEmailPattern:           string
    chatEnabled:                  boolean
    chatAllowAnonymous:           boolean
    chatName:                     NameDisplay
    chatReply:                    boolean
    chatThrottling:               number
    chatModerator:                boolean
    supportEnabled:               boolean
    appEnabled:                   boolean
    appTitle:                     string
    appURL:                       string
    appAdminURL:                  string
    presenterAlert:               string
    presenterAlertState:          AlertState
    questionsEnabled:             boolean
    questionsAllowAnonymous:      boolean
    questionsName:                NameDisplay
    questionsThrottling:          number
    questionsPrivate:             boolean
    questionsModerator:           boolean
    expireAuthTokenOnFirstUse:    boolean
    authTokenValidity:            number
    sentimentSenderAnalysis:      boolean
    sentimentSenderAutoPrevent:   boolean
    sentimentModeratorAnalysis:   boolean
    sentimentModeratorAutoAccept: boolean
    sentimentModeratorAutoReject: boolean
    activeAgendaPointId:          string | null
}

/*  the attributes of an event a client may set: all but its identity, its
    optimistic-locking version, and its lifecycle state, which changes by
    its transitions only  */
export const eventAttributes = [
    "title", "description", "language", "begin", "end",
    "loginInfo", "loginInfoToBeAccepted", "interactionInfo", "interactionInfoToBeAccepted",
    "allowAccessAnonymous", "accessEmailPattern",
    "chatEnabled", "chatAllowAnonymous", "chatName", "chatReply", "chatThrottling", "chatModerator",
    "supportEnabled", "appEnabled", "appTitle", "appURL", "appAdminURL",
    "presenterAlert", "presenterAlertState",
    "questionsEnabled", "questionsAllowAnonymous", "questionsName", "questionsThrottling",
    "questionsPrivate", "questionsModerator", "expireAuthTokenOnFirstUse", "authTokenValidity",
    "sentimentSenderAnalysis", "sentimentSenderAutoPrevent", "sentimentModeratorAnalysis",
    "sentimentModeratorAutoAccept", "sentimentModeratorAutoReject", "activeAgendaPointId"
] as const satisfies (keyof Event)[]

/*  the attributes of an event an attendee sees: its login and interaction
    information, but none of its access, moderation, or presenter
    configuration (SPEC-AM attendee-enter-event)  */
export const eventPublicAttributes = [
    "eventId", "version", "title", "description", "language", "begin", "end", "state",
    "loginInfo", "loginInfoToBeAccepted", "interactionInfo", "interactionInfoToBeAccepted",
    "chatEnabled", "chatAllowAnonymous", "chatName", "chatReply", "chatThrottling",
    "supportEnabled", "appEnabled", "appTitle", "appURL",
    "questionsEnabled", "questionsAllowAnonymous", "questionsName", "questionsThrottling", "questionsPrivate",
    "sentimentSenderAnalysis", "sentimentSenderAutoPrevent", "activeAgendaPointId"
] as const satisfies (keyof Event)[]
export type EventPublic = Pick<Event, (typeof eventPublicAttributes)[number]>

/*  the attributes of an event shown on its landing page before the login  */
export const eventLandingAttributes = [
    "eventId", "title", "description", "language", "begin", "end", "state",
    "loginInfo", "loginInfoToBeAccepted"
] as const satisfies (keyof Event)[]
export type EventLanding = Pick<Event, (typeof eventLandingAttributes)[number]>

/*  the draft of a new event  */
export type EventDraft = Pick<Event, "title" | "begin" | "end"> &
    Partial<Pick<Event, (typeof eventAttributes)[number]>>

export type AgendaPoint = {
    agendaPointId:                string
    version:                      number
    eventId:                      string
    text:                         string
    orderPosition:                number
    correspondingTags:            string[]
}
export type AgendaPointDraft = Pick<AgendaPoint, "eventId" | "text" | "orderPosition"> &
    Partial<Pick<AgendaPoint, "correspondingTags">>

export type QuestionTag = {
    questionTagId:                string
    version:                      number
    eventId:                      string
    text:                         string
    moderatorOnly:                boolean
    group:                        string
}
export type QuestionTagDraft = Pick<QuestionTag, "eventId" | "text"> &
    Partial<Pick<QuestionTag, "moderatorOnly" | "group">>

export type ResourceProviderParam = {
    resourceId:                   string
    providerId:                   string
    key:                          string
    version:                      number
    value:                        string
}
export type ResourceProviderParamDraft = Pick<ResourceProviderParam, "resourceId" | "providerId" | "key"> &
    Partial<Pick<ResourceProviderParam, "value">>

/*  a resource with its provider parameters, as far as the session may read
    them, and the playable URL the server resolves from them by the
    configured provider, so an attendee plays it without seeing them
    (SPEC-AM attendee-play-resource), null while a parameter is missing  */
export type Resource = {
    resourceId:                   string
    version:                      number
    channelId:                    string
    providerId:                   string
    active:                       boolean
    params:                       ResourceProviderParam[]
    url:                          string | null
}
export type ResourceDraft = Pick<Resource, "channelId" | "providerId"> &
    Partial<Pick<Resource, "active">>

/*  a streaming provider of the server configuration (SPEC-OV
    config-provisioning) with the keys of the parameters its resources need  */
export type Provider = {
    providerId:                   string
    name:                         string
    keys:                         string[]
}

export type Channel = {
    channelId:                    string
    version:                      number
    eventId:                      string
    name:                         string
    default:                      boolean
    resources:                    Resource[]
}
export type ChannelDraft = Pick<Channel, "eventId" | "name"> &
    Partial<Pick<Channel, "default">>

export type Role = {
    roleId:                       string
    version:                      number
    userId:                       string
    type:                         RoleType
}
export type RoleDraft = Pick<Role, "userId" | "type">

export type User = {
    userId:                       string
    version:                      number
    eventId:                      string | null
    email:                        string
    firstname:                    string
    lastname:                     string
    roles:                        Role[]
}
export type UserDraft = Pick<User, "email"> & { eventId: string } &
    Partial<Pick<User, "firstname" | "lastname">>

export type MessageText = {
    messageTextId:                string
    version:                      number
    messageId:                    string
    language:                     string
    text:                         string
}

/*  a message with its texts and question tags, where "senderEmail" is shown
    on hover (SPEC-FR name-appearance) and "liked" and "own" are the like
    and the authorship of the requesting session, absent in pushed messages  */
export type Message = {
    messageId:                    string
    version:                      number
    eventId:                      string
    type:                         MessageType
    timestamp:                    string
    timestampAnswered:            string | null
    state:                        MessageState
    originalLanguage:             string
    senderName:                   string
    senderEmail:                  string | null
    senderId:                     string | null
    presenterAnnotation:          string
    likes:                        number
    sentimentScore:               number | null
    edited:                       MessageEdited
    replyToId:                    string | null
    predecessorId:                string | null
    texts:                        MessageText[]
    questionTags:                 string[]
    liked?:                       boolean
    own?:                         boolean
}

/*  the message an attendee sees: without its sender reference, its
    sentiment score, and the moderator hints for the presenter  */
export type MessagePublic = Omit<Message, "senderId" | "sentimentScore" | "presenterAnnotation" | "predecessorId">

/*  the draft of a new message: its state, sender, and sentiment score are
    decided by the server, its sender name may be overridden by a moderator
    or set to "Anonymous" where the event allows it  */
export type MessageDraft = Pick<Message, "eventId" | "originalLanguage"> &
    Partial<Pick<Message, "type" | "replyToId" | "senderName">>

/*  the attributes of a message a client may change: its original text, its
    question tags, the presenter hint and ordering of a forwarded question,
    and its type for moving a chat to the support lane  */
export const messageAttributes = [
    "texts", "questionTags", "presenterAnnotation", "predecessorId", "type"
] as const satisfies (keyof Message)[]

export type EventStatistic = {
    eventStatisticId:             string
    version:                      number
    eventId:                      string
    timestamp:                    string
    numberOfIssuedAuthTokens:     number
    numberOfSentAuthTokens:       number
    numberOfUsedAuthTokens:       number
    numberOfSessionTokens:        number
    numberOfConnections:          number
}

export type ChannelStatistic = {
    channelStatisticId:           string
    version:                      number
    channelId:                    string
    timestamp:                    string
    numberOfViewers:              number
}

/*  a viewer statistic without its user reference, which the reports never need  */
export type UserStatistic = {
    userStatisticId:              string
    version:                      number
    eventId:                      string
    channelId:                    string | null
    timestamp:                    string
    browserType:                  string | null
    deviceType:                   string | null
    viewportWidth:                number | null
    viewportHeight:               number | null
}

/*  the viewer information a client reports periodically, with the channel
    it watches, which only the client keeps (SPEC-DR client-channel), absent
    while the event has no channel  */
export type Viewer = Partial<Pick<UserStatistic,
    "browserType" | "deviceType" | "viewportWidth" | "viewportHeight">> & { channelId?: string }

/*  the statistics of an event over time  */
export type Statistics = {
    event:                        EventStatistic[]
    channels:                     ChannelStatistic[]
    users:                        UserStatistic[]
}

/*  ==== INTERACTIONS =====================================================  */

/*  the credential of a call: the session token of a login and the role it
    acts in, or the configured administrator account, which needs no event,
    where the services open to an anonymous visitor take null instead
    (SPEC-AM attendee-watch-anonymously)  */
export type Credential =
    { session: string, role: SessionRole } |
    { username: string, password: string }

/*  the result of a successful login  */
export type Login = {
    sessionId:                    string
    userId:                       string
    roles:                        SessionRole[]
}

/*  an attendee of the sheet of the Event Registration System  */
export type Attendee = {
    email:                        string
    firstname?:                   string
    lastname?:                    string
}

/*  the personal access of an imported attendee for the returned sheet  */
export type Access = {
    email:                        string
    created:                      boolean
    token:                        string
    url:                          string
}

/*  an exported attendee input of a finished event (SPEC-FR export-inputs)  */
export type MessageExport = {
    timestamp:                    string
    type:                         MessageType
    state:                        MessageState
    likes:                        number
    senderName:                   string
    originalLanguage:             Language
    texts:                        { language: string, text: string }[]
}

/*  the normalized form of an email address, by which a user is identified
    within an event: trimmed, with its domain part compared
    case-insensitively, hence lower-cased (SPEC-DM User.email)  */
export const normalizeEmail = (email: string): string => {
    const address = email.trim()
    const at      = address.lastIndexOf("@")
    return at === -1 ? address : address.slice(0, at) + address.slice(at).toLowerCase()
}

/*  the access URL fragment of an event, optionally personalized by the
    user email and carrying an automatic-access token (SPEC-FR
    individual-url, personalized-url, automatic-url)  */
export const accessURL = (eventId: string, email?: string, token?: string): string =>
    `#/event=${encodeURIComponent(eventId)}` +
    (email === undefined ? "" : `&user=${encodeURIComponent(email)}`) +
    (token === undefined ? "" : `&token=${encodeURIComponent(token)}`)

/*  ==== SERVICES (request/response) ======================================  */

export type Services = {
    /*  authentication  */
    "auth/landing":     (eventId: string) => EventLanding
    "auth/challenge":   (eventId: string, email: string) => void
    "auth/login":       (eventId: string, email: string, token: string, consent: boolean) => Login
    "auth/logout":      (cred: Credential) => void

    /*  events  */
    "event/list":       (cred: Credential) => Event[]
    "event/read":       (cred: Credential | null, eventId: string) => Event | EventPublic
    "event/create":     (cred: Credential, draft: EventDraft) => Event
    "event/update":     (cred: Credential, event: Event) => Event
    "event/delete":     (cred: Credential, event: Event) => void
    "event/transition": (cred: Credential, event: Event, transition: EventTransition) => Event
    "event/export":     (cred: Credential, eventId: string) => string
    "event/import":     (cred: Credential, yaml: string) => Event

    /*  agenda  */
    "agenda/list":      (cred: Credential, eventId: string) => AgendaPoint[]
    "agenda/create":    (cred: Credential, draft: AgendaPointDraft) => AgendaPoint
    "agenda/update":    (cred: Credential, agendaPoint: AgendaPoint) => AgendaPoint
    "agenda/delete":    (cred: Credential, agendaPoint: AgendaPoint) => void

    /*  question tags  */
    "tag/list":         (cred: Credential, eventId: string) => QuestionTag[]
    "tag/create":       (cred: Credential, draft: QuestionTagDraft) => QuestionTag
    "tag/update":       (cred: Credential, tag: QuestionTag) => QuestionTag
    "tag/delete":       (cred: Credential, tag: QuestionTag) => void

    /*  channels, resources, and provider parameters  */
    "provider/list":    (cred: Credential) => Provider[]
    "channel/list":     (cred: Credential | null, eventId: string) => Channel[]
    "channel/create":   (cred: Credential, draft: ChannelDraft) => Channel
    "channel/update":   (cred: Credential, channel: Channel) => Channel
    "channel/delete":   (cred: Credential, channel: Channel) => void
    "resource/create":  (cred: Credential, draft: ResourceDraft) => Resource
    "resource/update":  (cred: Credential, resource: Resource) => Resource
    "resource/delete":  (cred: Credential, resource: Resource) => void
    "param/create":     (cred: Credential, draft: ResourceProviderParamDraft) => ResourceProviderParam
    "param/update":     (cred: Credential, param: ResourceProviderParam) => ResourceProviderParam
    "param/delete":     (cred: Credential, param: ResourceProviderParam) => void

    /*  access list, roles, and the registration exchange  */
    "user/list":        (cred: Credential, eventId: string) => User[]
    "user/create":      (cred: Credential, draft: UserDraft) => User
    "user/update":      (cred: Credential, user: User) => User
    "user/delete":      (cred: Credential, user: User) => void
    "role/create":      (cred: Credential, draft: RoleDraft) => Role
    "role/delete":      (cred: Credential, role: Role) => void
    "token/import":     (cred: Credential, eventId: string, attendees: Attendee[]) => Access[]

    /*  messages  */
    "message/list":     (cred: Credential, eventId: string) => (Message | MessagePublic)[]
    "message/read":     (cred: Credential, messageId: string) => Message | MessagePublic
    "message/create":   (cred: Credential, draft: MessageDraft, text: string, questionTags: string[]) => Message | MessagePublic
    "message/update":   (cred: Credential, message: Message) => Message | MessagePublic
    "message/delete":   (cred: Credential, message: Message) => Message | MessagePublic
    "message/like":     (cred: Credential, messageId: string, liked: boolean) => Message | MessagePublic
    "message/transition": (cred: Credential, message: Message, transition: MessageTransition) => Message
    "message/export":   (cred: Credential, eventId: string) => MessageExport[]

    /*  statistics  */
    "stats/viewer":     (cred: Credential | null, viewer: Viewer, eventId?: string) => void
    "stats/read":       (cred: Credential, eventId: string) => Statistics
}

/*  ==== EVENTS (live push) ===============================================  */

/*  a change every attendee of the event may see, pushed with its data, so
    thousands of clients follow it without a request (SPEC-AP pub-sub)  */
export type PublicChange =
    { kind: "event",           event:     EventPublic   } |
    { kind: "agenda",          agenda:    AgendaPoint[] } |
    { kind: "tags",            tags:      QuestionTag[] } |
    { kind: "channels",        channels:  Channel[]     } |
    { kind: "message",         message:   MessagePublic } |
    { kind: "message-revoked", messageId: string        }

/*  a change only some sessions may see, pushed without its data, so the
    receiver re-reads it through an authorized service call, where the
    "session" kind tells a session it was closed by a newer login  */
export type Notice = {
    kind: "event" | "agenda" | "tags" | "channels" | "users" | "message" | "statistics" | "session"
    id?:  string
}

export type Events = {
    [ name: `event/${string}/public` ]:              (change: PublicChange) => void
    [ name: `event/${string}/operator` ]:            (notice: Notice) => void
    [ name: `event/${string}/session/${string}` ]:   (notice: Notice) => void
}

/*  the topics of an event: the public one of its audience, the one of its
    operators (managers, moderators, and presenters), and the one of a session  */
export const topicPublic   = (eventId: string): `event/${string}/public`   => `event/${eventId}/public`
export const topicOperator = (eventId: string): `event/${string}/operator` => `event/${eventId}/operator`
export const topicSession  = (eventId: string, sessionId: string): `event/${string}/session/${string}` =>
    `event/${eventId}/session/${sessionId}`

