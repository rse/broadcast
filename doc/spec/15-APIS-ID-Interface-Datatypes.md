---
Created:  2026-08-30 00:49
Modified: 2026-12-21 16:01
---

APIS: Interface Datatypes (ID)
==============================

TYPE: LogLevel
--------------

-   INTERFACES: [[INTERFACE:server-cli]]
-   BASE:       `enum(error,warning,info,debug)`

The verbosity level of the server log, from errors only up to debugging details,
BECAUSE the amount of log output has to be tuned per environment.

TYPE: Configuration
-------------------

-   INTERFACES: [[INTERFACE:server-cli]]

The structure of the YAML configuration file, whose keys are also
the surface of the recognized `BROADCAST_*` environment variables
(`BROADCAST_ADMIN_USERNAME` maps onto `adminUsername`) and of the
corresponding command-line options, where an unrecognized key is a fatal
startup error, BECAUSE one schema has to define all three configuration
layers consistently.

### FIELD

-   adminUsername; TYPE: `string`; CONSTRAINT: `non-empty email address`;
    The email address of the administrator, serving as the user name of the password login and as the email of the
    login challenge ([[RULE:administrator-password]], [[RULE:administrator-access]]),
    BECAUSE the administrator has one identity for entering the overview and the events.

-   adminPassword; TYPE: `string`; CONSTRAINT: `non-empty`;
    The password of the administrator for the password login,
    BECAUSE the administrator account has to be protected.

-   mqttUrl; TYPE: `string`; DEFAULT: [[DEFAULT_MQTT_URL]];
    The URL of the MQTT broker the server connects to, including the credentials and the topic prefix,
    BECAUSE the server exchanges all live data through the broker.

-   dbUrl; TYPE: `string`; DEFAULT: [[DEFAULT_DB_URL]];
    The URL of the PostgreSQL database the server persists into,
    BECAUSE the authoritative state has to be stored in the database tier.

-   directory; TYPE: `string`; DEFAULT: [[DEFAULT_DIRECTORY]];
    The directory of the static client content the server delivers,
    BECAUSE the client bundle is distributed alongside the server.

-   logLevel; TYPE: [[LogLevel]]; DEFAULT: `info`;
    The verbosity level of the server log,
    BECAUSE the amount of log output has to be tuned per environment.

-   workers; TYPE: `integer`; DEFAULT: `1`; CONSTRAINT: `1..n`;
    The number of worker processes the primary process pre-forks,
    BECAUSE the load-balanced traffic of the broker has to be spread over several processes.

-   mailUrl; TYPE: `string`; DEFAULT: `""`; CONSTRAINT: `empty or URL of a GraphQL endpoint`;
    The URL of the GraphQL mail-sending API of the email gateway, where an empty URL disables the sending and writes
    every mail to the log at level `debug` only,
    BECAUSE the login challenge mails its tokens through an external gateway.

-   mailToken; TYPE: `string`; DEFAULT: `""`;
    The bearer token authenticating the server at the email gateway, sent only if not empty,
    BECAUSE the gateway accepts mails from authorized senders only.

-   mailMutation; TYPE: `string`; DEFAULT: `""`; CONSTRAINT: `non-empty once mailUrl is set`;
    The GraphQL mutation the server sends to the email gateway with the variables `to`, `subject`, and `text`,
    BECAUSE the mutation of the gateway is defined by the gateway, not by the server.

-   llmUrl; TYPE: `string`; DEFAULT: `""`; CONSTRAINT: `empty or URL of an Ollama API`;
    The URL of the LLM service translating the message texts, where an empty URL disables the translation,
    BECAUSE the translation is delegated to an external AI/LLM service.

-   llmModel; TYPE: `string`; DEFAULT: `""`; CONSTRAINT: `non-empty once llmUrl is set`;
    The name of the model the LLM service translates with,
    BECAUSE the service hosts several models of differing quality and cost.

-   providers; TYPE: [[ProviderConfig]]; ARITY: `0..n`; DEFAULT: `{}`;
    The streaming providers keyed by their provider id,
    BECAUSE every resource binds to one configured streaming provider.

### CONSTANT

-   ENV_PREFIX; TYPE: `string`; VALUE: `BROADCAST_`;
    The prefix of all environment variables overriding configuration parameters, where a double
    underscore separates the nesting path segments and a single underscore the words of one
    camel-cased segment,
    BECAUSE the server has to ignore the unrelated variables of the ambient environment.

-   DEFAULT_MQTT_URL; TYPE: `string`; VALUE: `wss://example:example@127.0.0.1:1883/pr/api/server/?topic=broadcast`;
    The built-in default of the MQTT broker URL,
    BECAUSE the server has to start against a local broker without any configuration.

-   DEFAULT_DB_URL; TYPE: `string`; VALUE: `postgres://127.0.0.1:5432/broadcast`;
    The built-in default of the PostgreSQL database URL,
    BECAUSE the server has to start against a local database without any configuration.

-   DEFAULT_DIRECTORY; TYPE: `string`; VALUE: `client/dst`;
    The built-in default of the static content directory, resolved relative to the installation of the server,
    BECAUSE the client bundle is built next to the server by default.

-   RESPAWN_DELAY; TYPE: `duration`; VALUE: `1000 ms`;
    The backoff delay before an unexpectedly dead worker process is respawned,
    BECAUSE a tight crash-loop would hammer the broker and the database.

TYPE: ProviderConfig
--------------------

-   INTERFACES: [[INTERFACE:server-cli]]

A streaming provider of the configuration, keyed by its provider id,
BECAUSE the playable URL of a resource is derived from its provider.

### FIELD

-   name; TYPE: `string`; CONSTRAINT: `non-empty`;
    The display name of the provider,
    BECAUSE managers pick the provider of a resource by name.

-   url; TYPE: `string`; CONSTRAINT: `http(s) URL template with {key} placeholders`;
    The template of the playable URL, whose placeholders name the keys of the provider parameters of a resource,
    BECAUSE the server resolves the playable URL of a resource from its parameters without exposing them.

TYPE: SessionRole
-----------------

-   INTERFACES: [[INTERFACE:client-services]]
-   BASE:       `enum(attendee,moderator,presenter,manager,administrator)`

The persona role a session acts in for a call,
BECAUSE one user may hold several roles of an event and the views of the client act in one of them.

TYPE: EventTransition
---------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   BASE:       `enum(publish,start,finish)`

The transition of the event lifecycle a client triggers ([[LIFECYCLE:event]]),
BECAUSE the state of an event changes by its transitions only.

TYPE: MessageTransition
-----------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   BASE:       `enum(accept,reject,forward,answer,suspend)`

The transition of the message lifecycle a client triggers explicitly ([[LIFECYCLE:message]]),
BECAUSE the remaining transitions happen implicitly on the creation or the update of a message.

TYPE: Language
--------------

-   INTERFACES: [[INTERFACE:client-services]], [[INTERFACE:event-topics]]
-   BASE:       `enum(de,en)`

The ISO 639-1 code of a language of the events, the message texts, and their translations,
BECAUSE all events are held in German or English ([[PREMISE:two-languages]]).

TYPE: Credential
----------------

-   INTERFACES: [[INTERFACE:client-services]]
-   BASE:       [[SessionCredential]], [[AdminCredential]]

The credential of a call, either a session of a login or the password login of the administrator,
BECAUSE every service authorizes its caller before it serves.

TYPE: SessionCredential
-----------------------

-   INTERFACES: [[INTERFACE:client-services]]

The session token of a login together with the role it acts in,
BECAUSE the server authorizes a call by the roles of the session.

### FIELD

-   session; TYPE: `uuid`;
    The session id of the login,
    BECAUSE the session token proves the login.

-   role; TYPE: [[SessionRole]];
    The role the session acts in,
    BECAUSE the call is authorized for this role only.

TYPE: AdminCredential
---------------------

-   INTERFACES: [[INTERFACE:client-services]]

The configured user name and password of the administrator ([[RULE:administrator-password]]),
BECAUSE the administrator calls the services without any event.

### FIELD

-   username; TYPE: `string`;
    The configured administrator user name,
    BECAUSE it identifies the administrator.

-   password; TYPE: `string`;
    The configured administrator password,
    BECAUSE it proves the identity of the administrator.

TYPE: Login
-----------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:SessionToken]]

The result of a successful login,
BECAUSE the client keeps the session for all further calls of the event.

### FIELD

-   sessionId; TYPE: `uuid`;
    The id of the new session,
    BECAUSE it is the credential of all further calls.

-   userId; TYPE: `uuid`;
    The id of the logged-in user,
    BECAUSE the client tells its own messages apart.

-   roles; TYPE: [[SessionRole]]; ARITY: `1..n`;
    The roles the session may act in, always including `attendee` except for the administrator,
    BECAUSE the client offers the views of these roles.

TYPE: Event
-----------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:Event]]

An event with all its settings, carrying the attributes and the `activeAgendaPoint` relation of [[ENTITY:Event]],
BECAUSE managers and the administrator configure every setting.

TYPE: EventPublic
-----------------

-   INTERFACES: [[INTERFACE:client-services]], [[INTERFACE:event-topics]]
-   MATERIALIZES: [[ENTITY:Event]]

An event without the attributes `allowAccessAnonymous`, `accessEmailPattern`, `chatModerator`, `appAdminURL`,
`presenterAlert`, `presenterAlertState`, `questionsModerator`, `expireAuthTokenOnFirstUse`, `authTokenValidity`,
`sentimentModeratorAnalysis`, `sentimentModeratorAutoAccept`, and `sentimentModeratorAutoReject`,
BECAUSE an attendee sees none of the access, moderation, or presenter configuration ([[PERMISSION:attendee-enter-event]]).

TYPE: EventLanding
------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:Event]]

An event reduced to the attributes `eventId`, `title`, `description`, `language`, `begin`, `end`, `state`,
`loginInfo`, and `loginInfoToBeAccepted`,
BECAUSE the login page shows the event before anybody is authorized.

TYPE: EventDraft
----------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:Event]]

The settings of a new event, where `title`, `begin`, and `end` are mandatory and every other attribute
takes its default if absent,
BECAUSE the server decides the identity, the version, and the initial state of the event.

TYPE: AgendaPoint
-----------------

-   INTERFACES: [[INTERFACE:client-services]], [[INTERFACE:event-topics]]
-   MATERIALIZES: [[ENTITY:AgendaPoint]]

An agenda point with the ids of its `correspondingTags`,
BECAUSE attendees follow the agenda and managers curate it.

TYPE: AgendaPointDraft
----------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:AgendaPoint]]

The attributes of a new agenda point, where `eventId`, `text`, and `orderPosition` are mandatory
and `correspondingTags` is optional,
BECAUSE the server decides the identity and the version of the agenda point.

TYPE: QuestionTag
-----------------

-   INTERFACES: [[INTERFACE:client-services]], [[INTERFACE:event-topics]]
-   MATERIALIZES: [[ENTITY:QuestionTag]]

A question tag of an event,
BECAUSE attendees and moderators attach tags to questions.

TYPE: QuestionTagDraft
----------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:QuestionTag]]

The attributes of a new question tag, where `eventId` and `text` are mandatory,
BECAUSE the server decides the identity and the version of the tag.

TYPE: Channel
-------------

-   INTERFACES: [[INTERFACE:client-services]], [[INTERFACE:event-topics]]
-   MATERIALIZES: [[ENTITY:Channel]]

A channel with its resources embedded,
BECAUSE the client switches streams without a further call.

### FIELD

-   resources; TYPE: [[Resource]]; ARITY: `0..n`;
    The resources of the channel,
    BECAUSE the client plays the active one.

TYPE: ChannelDraft
------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:Channel]]

The attributes of a new channel, where `eventId` and `name` are mandatory,
BECAUSE the server decides the identity and the version of the channel.

TYPE: Resource
--------------

-   INTERFACES: [[INTERFACE:client-services]], [[INTERFACE:event-topics]]
-   MATERIALIZES: [[ENTITY:Resource]]

A resource with the provider parameters the session may read and its resolved playable URL,
BECAUSE an attendee plays the resource without seeing its parameters ([[PERMISSION:attendee-play-resource]]).

### FIELD

-   params; TYPE: [[ResourceProviderParam]]; ARITY: `0..n`;
    The provider parameters of the resource, empty for an attendee,
    BECAUSE only the administrator maintains them.

-   url; TYPE: `string`; ARITY: `0..1`;
    The playable URL resolved from the template of the provider ([[ProviderConfig]]), absent while a parameter is missing,
    BECAUSE the client embeds the player of this URL.

TYPE: ResourceDraft
-------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:Resource]]

The attributes of a new resource, where `channelId` and `providerId` are mandatory,
BECAUSE the server decides the identity and the version of the resource.

TYPE: ResourceProviderParam
---------------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:ResourceProviderParam]]

A provider parameter of a resource, whose `key` is a placeholder of the URL template of its provider,
BECAUSE the parameters address the stream of the provider.

TYPE: ResourceProviderParamDraft
--------------------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:ResourceProviderParam]]

The attributes of a new provider parameter, where `resourceId`, `providerId`, and `key` are mandatory,
BECAUSE the parameter is identified by them.

TYPE: Provider
--------------

-   INTERFACES: [[INTERFACE:client-services]]

A configured streaming provider as offered to the client,
BECAUSE managers bind resources to the configured providers.

### FIELD

-   providerId; TYPE: `string`;
    The id of the provider in the configuration,
    BECAUSE resources reference it.

-   name; TYPE: `string`;
    The display name of the provider,
    BECAUSE managers pick the provider by name.

-   keys; TYPE: `string`; ARITY: `0..n`;
    The keys of the parameters a resource of the provider needs,
    BECAUSE the administrator has to supply a value for each of them.

TYPE: User
----------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:User]], [[ENTITY:Role]]

A user with its roles embedded, carrying the id of its event, which is absent for the administrator,
BECAUSE managers maintain the access list and the roles together.

### FIELD

-   roles; TYPE: [[Role]]; ARITY: `0..n`;
    The roles granted to the user,
    BECAUSE managers grant and revoke them per user.

TYPE: UserDraft
---------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:User]]

The attributes of a new user of an event, where `eventId` and `email` are mandatory,
BECAUSE the server decides the identity and the version of the user.

TYPE: Role
----------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:Role]]

A role granted to a user, carrying the id of its user,
BECAUSE roles are granted and revoked one by one.

TYPE: RoleDraft
---------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:Role]]

The `userId` and the `type` of a new role,
BECAUSE the server decides the identity and the version of the role.

TYPE: Message
-------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:Message]], [[ENTITY:MessageText]]

A message with its texts embedded and the ids of its question tags,
BECAUSE moderators, presenters, and managers see every detail of a message.

### FIELD

-   texts; TYPE: [[MessageText]]; ARITY: `0..n`;
    The original text and the translations of the message,
    BECAUSE the client shows the text in the chosen language.

-   senderEmail; TYPE: `string`; ARITY: `0..1`;
    The email address of the sender, absent for a message sent as "Anonymous",
    BECAUSE the email is exposed on hover ([[REQUIREMENT:name-appearance]]).

-   liked; TYPE: `boolean`; ARITY: `0..1`;
    Whether the calling session likes the message, absent in a pushed message,
    BECAUSE the client shows the own like.

-   own; TYPE: `boolean`; ARITY: `0..1`;
    Whether the calling session sent the message, absent in a pushed message,
    BECAUSE the client offers editing and deleting for own messages only.

TYPE: MessagePublic
-------------------

-   INTERFACES: [[INTERFACE:client-services]], [[INTERFACE:event-topics]]
-   MATERIALIZES: [[ENTITY:Message]], [[ENTITY:MessageText]]

A message without the fields `senderId`, `sentimentScore`, `presenterAnnotation`, and `predecessorId`,
BECAUSE an attendee sees neither the sender reference nor the moderation details ([[PERMISSION:attendee-read-message]]).

TYPE: MessageDraft
------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:Message]]

The attributes of a new message, where `eventId` and `originalLanguage` are mandatory and `type`, `replyToId`,
and `senderName` are optional, the latter honored for a moderator or as "Anonymous" where the event allows it,
BECAUSE the server decides the state, the sender, and the sentiment score of the message.

TYPE: MessageText
-----------------

-   INTERFACES: [[INTERFACE:client-services]], [[INTERFACE:event-topics]]
-   MATERIALIZES: [[ENTITY:MessageText]]

A language-specific text of a message, carrying the id of its message,
BECAUSE the original and the translations are separate texts.

TYPE: MessageExport
-------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:Message]], [[ENTITY:MessageText]]

An exported attendee input of a finished event ([[REQUIREMENT:export-inputs]]),
BECAUSE the organizers keep a durable record of the interaction.

### FIELD

-   timestamp; TYPE: `datetime`;
    The time the sender created the message,
    BECAUSE the record is chronological.

-   type; TYPE: `enum(Chat,Support,Question)`;
    The type of the message,
    BECAUSE chats and questions are evaluated separately.

-   state; TYPE: `enum(pending,accepted,rejected,forwarded,answered,suspended)`;
    The final state of the message,
    BECAUSE the record shows what reached the stage.

-   likes; TYPE: `integer`;
    The conserved like count of the message,
    BECAUSE the record shows the relevance for the audience.

-   senderName; TYPE: `string`;
    The anonymized sender name of the message,
    BECAUSE the record shows moderator-authored messages apart.

-   originalLanguage; TYPE: [[Language]];
    The language the message was written in,
    BECAUSE the original text has to be told apart from its translations.

-   texts; TYPE: [[ExportText]]; ARITY: `0..n`;
    The original text and the translations of the message,
    BECAUSE the record keeps the content of the message.

TYPE: ExportText
----------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:MessageText]]

A text of an exported message, reduced to its `language` and its `text`,
BECAUSE the record needs no identities.

TYPE: EventStatistic
--------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:EventStatistic]]

A snapshot of the event-wide counts,
BECAUSE the statistics dashboard plots them over time.

TYPE: ChannelStatistic
----------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:ChannelStatistic]]

A snapshot of the viewers of a channel, carrying the id of its channel,
BECAUSE the statistics dashboard shows the popularity of the channels.

TYPE: UserStatistic
-------------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:UserStatistic]]

A viewer statistic without its user reference,
BECAUSE the reports need the audience composition but never the identity of a viewer.

TYPE: Statistics
----------------

-   INTERFACES: [[INTERFACE:client-services]]

All statistics of an event over time,
BECAUSE the statistics dashboard shows them together.

### FIELD

-   event; TYPE: [[EventStatistic]]; ARITY: `0..n`;
    The snapshots of the event-wide counts,
    BECAUSE they form the attendee curve.

-   channels; TYPE: [[ChannelStatistic]]; ARITY: `0..n`;
    The snapshots of the channel viewers,
    BECAUSE they form the channel distribution.

-   users; TYPE: [[UserStatistic]]; ARITY: `0..n`;
    The viewer statistics,
    BECAUSE they form the audience composition.

TYPE: Viewer
------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:UserStatistic]]

The viewer information a client reports periodically, consisting of the optional attributes `browserType`,
`deviceType`, `viewportWidth`, and `viewportHeight`, and the watched channel,
BECAUSE the client alone knows its browser, device, viewport, and channel choice.

### FIELD

-   channelId; TYPE: `uuid`; ARITY: `0..1`;
    The id of the channel the viewer currently watches, absent while the event has no channel,
    BECAUSE only the client keeps the channel choice ([[RULE:client-channel]]).

### CONSTANT

-   viewerInterval; TYPE: `duration`; VALUE: `5 minutes`;
    The interval in which a client reports its viewer information,
    BECAUSE the reports double as the liveness signal of an active connection.

TYPE: Attendee
--------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:User]]

An attendee of the sheet of the Event Registration System, with the mandatory `email` and the optional
`firstname` and `lastname`,
BECAUSE the import creates the users of the access list from the sheet.

TYPE: Access
------------

-   INTERFACES: [[INTERFACE:client-services]]
-   MATERIALIZES: [[ENTITY:AuthorizationToken]]

The personal access of an imported attendee for the sheet returned to the Event Registration System,
BECAUSE the registration system distributes the access URLs ([[REQUIREMENT:registration-export]]).

### FIELD

-   email; TYPE: `string`;
    The email address of the attendee,
    BECAUSE the sheet rows are matched by email.

-   created; TYPE: `boolean`;
    Whether the import created the user, as opposed to having found it,
    BECAUSE a repeated import must not duplicate invitations.

-   token; TYPE: `string`; CONSTRAINT: `six digits as NNN-NNN`;
    The pre-generated authorization token of the attendee, unchanged on a repeated import,
    BECAUSE an already distributed URL must stay valid.

-   url; TYPE: `string`;
    The personal access URL fragment carrying event, user, and token ([[REQUIREMENT:automatic-url]]),
    BECAUSE the attendee joins by this URL.

TYPE: PublicChange
------------------

-   INTERFACES: [[INTERFACE:event-topics]]

A change every attendee of an event may see, pushed together with its data, where exactly the field
named by the `kind` is present,
BECAUSE thousands of clients follow the change without a request.

### FIELD

-   kind; TYPE: `enum(event,agenda,tags,channels,message,message-revoked)`;
    The kind of the change,
    BECAUSE the client applies each kind differently.

-   event; TYPE: [[EventPublic]]; ARITY: `0..1`;
    The changed event, present for kind `event`,
    BECAUSE configuration changes apply live ([[REQUIREMENT:config-propagation]]).

-   agenda; TYPE: [[AgendaPoint]]; ARITY: `0..n`;
    The complete agenda, present for kind `agenda`,
    BECAUSE a reordering touches several agenda points at once.

-   tags; TYPE: [[QuestionTag]]; ARITY: `0..n`;
    The tags usable by attendees, present for kind `tags`,
    BECAUSE attendees attach only the public tags.

-   channels; TYPE: [[Channel]]; ARITY: `0..n`;
    The complete channels with their resources, present for kind `channels`,
    BECAUSE a provider switch has to reach every client ([[REQUIREMENT:provider-switch]]).

-   message; TYPE: [[MessagePublic]]; ARITY: `0..1`;
    The message which became or stays visible to the audience, present for kind `message`,
    BECAUSE the audience sees accepted messages live.

-   messageId; TYPE: `uuid`; ARITY: `0..1`;
    The id of the message which is no longer visible to the audience, present for kind `message-revoked`,
    BECAUSE a resubmitted or moved message has to disappear from the audience.

TYPE: Notice
------------

-   INTERFACES: [[INTERFACE:event-topics]]

A data-less notice of a change only some sessions may see,
BECAUSE the receiver re-reads the change through an authorized call.

### FIELD

-   kind; TYPE: `enum(event,agenda,tags,channels,users,message,statistics,session)`;
    The kind of the changed data, where `session` tells a session it was closed by a newer login,
    BECAUSE the receiver re-reads the data of this kind ([[RULE:single-session]]).

-   id; TYPE: `string`; ARITY: `0..1`;
    The id of the changed object, if a single one changed,
    BECAUSE the receiver re-reads only this object.
