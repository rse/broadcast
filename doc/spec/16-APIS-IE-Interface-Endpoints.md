---
Created:  2026-08-30 00:49
Modified: 2026-12-21 16:01
---

APIS: Interface Endpoints (IE)
==============================

ENDPOINT: broadcast-server
--------------------------

-   INTERFACE:   [[INTERFACE:server-cli]]
-   OPERATION:   command
-   LOCATOR:     `broadcast-server [options]`

The sole command of the program, which loads the layered configuration,
brings the database schema up to date, pre-forks the configured number
of worker processes, supervises them (respawning a dead one after the
[[RESPAWN_DELAY]]), and runs until it receives a `SIGINT` or `SIGTERM`
signal, which it forwards to all workers before terminating gracefully,
BECAUSE the server is a long-running daemon whose process model has to
stay uniform even for a single worker.

-   OPTION: --version; ALIAS: `-V`; TYPE: `boolean`; DEFAULT: `false`;
    Prints the name and version of the program and exits,
    BECAUSE the deployed version has to be identifiable.

-   OPTION: --help; ALIAS: `-h`; TYPE: `boolean`; DEFAULT: `false`;
    Prints the usage of the program and exits,
    BECAUSE the options have to be discoverable on the command line.

-   OPTION: --log-level; ALIAS: `-l`; TYPE: [[LogLevel]]; DEFAULT: `info`;
    Overrides the `logLevel` configuration parameter,
    BECAUSE the verbosity has to be raised ad-hoc for troubleshooting.

-   OPTION: --config; ALIAS: `-c`; TYPE: `string`; CONSTRAINT: `readable YAML file`;
    The configuration file of the structure [[Configuration]], merged over the built-in defaults,
    BECAUSE a deployment has to keep its parameters in one versioned file.

-   OPTION: --env; ALIAS: `-e`; TYPE: `string`; CONSTRAINT: `readable dotenv file`;
    The environment file loaded in addition to, and overriding, the `.env` file of the current working directory,
    BECAUSE secrets have to be injected without appearing in the configuration file or the command line.

-   OPTION: --admin-username; ALIAS: `-u`; TYPE: `string`;
    Overrides the `adminUsername` configuration parameter,
    BECAUSE the administrator account has to be settable per environment.

-   OPTION: --admin-password; ALIAS: `-p`; TYPE: `string`;
    Overrides the `adminPassword` configuration parameter,
    BECAUSE the administrator account has to be settable per environment.

-   OPTION: --mqtt-url; ALIAS: `-m`; TYPE: `string`; DEFAULT: [[DEFAULT_MQTT_URL]];
    Overrides the `mqttUrl` configuration parameter,
    BECAUSE the broker differs per environment.

-   OPTION: --db-url; ALIAS: `-D`; TYPE: `string`; DEFAULT: [[DEFAULT_DB_URL]];
    Overrides the `dbUrl` configuration parameter,
    BECAUSE the database differs per environment.

-   OPTION: --directory; ALIAS: `-d`; TYPE: `string`; DEFAULT: [[DEFAULT_DIRECTORY]]; CONSTRAINT: `existing directory`;
    Overrides the `directory` configuration parameter,
    BECAUSE the client bundle may be deployed apart from the server.

-   OPTION: --workers; ALIAS: `-w`; TYPE: `integer`; DEFAULT: `1`; CONSTRAINT: `1..n`;
    Overrides the `workers` configuration parameter, rejecting a non-positive or non-integer value as a usage error,
    BECAUSE the process count has to match the CPU resources of the environment.

-   RESULT: log; TYPE: `text`; ARITY: `*`;
    The log lines written to the standard output, each carrying the timestamp, the level, and the originating primary or
    worker process, with the credentials of all URL-valued parameters redacted,
    BECAUSE the operator has to trace the server without ever seeing a secret.

-   RESULT: exit-code; TYPE: `integer`; CONSTRAINT: `0 or 1`;
    The process exit code, `0` after a graceful termination, after `--help`, and after `--version`, and `1` after a
    usage error, an invalid configuration, a failed database migration, or a failed shutdown,
    BECAUSE the process supervisor has to tell a clean stop from a failure.

ENDPOINT: auth-landing
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   OPERATION:   publish
-   LOCATOR:     `auth/landing`

Reads the landing information of an event before any login,
BECAUSE the login page presents the event and its login information.

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `1`;
    The id of the event of the access URL,
    BECAUSE the landing page belongs to one event.

-   RESULT: event; TYPE: [[EventLanding]];
    The event as shown before the login,
    BECAUSE nothing beyond it may leave the server unauthorized.

ENDPOINT: auth-challenge
------------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:attendee-prove-email]], [[PERMISSION:administrator-auth-tokens]]
-   OPERATION:   publish
-   LOCATOR:     `auth/challenge`

Issues an authorization token for an email address granted access and sends it by email,
BECAUSE the attendee proves control of the email address by returning it ([[SCENARIO:authenticate-token]]).

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `1`;
    The id of the event to log in to,
    BECAUSE access is granted per event.

-   ARGUMENT: email; TYPE: `string`; ARITY: `1`;
    The email address of the attendee,
    BECAUSE the token is sent to it.

ENDPOINT: auth-login
--------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:attendee-prove-email]], [[PERMISSION:administrator-auth-tokens]]
-   OPERATION:   publish
-   LOCATOR:     `auth/login`

Consumes an authorization token and issues a session, closing any prior session of the user ([[RULE:single-session]]),
BECAUSE only a proven identity enters the event.

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `1`;
    The id of the event to log in to,
    BECAUSE the session belongs to one event.

-   ARGUMENT: email; TYPE: `string`; ARITY: `1`;
    The email address the token was issued for,
    BECAUSE the token authorizes exactly one user.

-   ARGUMENT: token; TYPE: `string`; ARITY: `1`; CONSTRAINT: `six digits as NNN-NNN`;
    The emailed or pre-generated authorization token,
    BECAUSE it proves control of the email address.

-   ARGUMENT: consent; TYPE: `boolean`; ARITY: `1`;
    Whether the attendee accepted the login information,
    BECAUSE some events require the consent before joining ([[REQUIREMENT:user-consent]]).

-   RESULT: login; TYPE: [[Login]];
    The new session,
    BECAUSE it is the credential of all further calls.

ENDPOINT: auth-logout
---------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   OPERATION:   publish
-   LOCATOR:     `auth/logout`

Closes the session of the caller,
BECAUSE an attendee leaving the event frees the session.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the session to close,
    BECAUSE only the own session can be closed.

ENDPOINT: event-list
--------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:administrator-events]]
-   OPERATION:   publish
-   LOCATOR:     `event/list`

Lists every event in every state,
BECAUSE the administrator reaches the events through the overview ([[SCENARIO:administer-event-list]]).

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   RESULT: events; TYPE: [[TYPE:Event]]; ARITY: `0..n`;
    All events,
    BECAUSE the overview lists them.

ENDPOINT: event-read
--------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:attendee-enter-event]], [[PERMISSION:attendee-watch-anonymously]], [[PERMISSION:moderator-enter-event]],
                 [[PERMISSION:presenter-enter-event]], [[PERMISSION:manager-configure-event]],
                 [[PERMISSION:administrator-events]]
-   OPERATION:   publish
-   LOCATOR:     `event/read`

Reads an event in the projection the role of the caller may see,
BECAUSE every view starts from the event.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the projection depends on the role.

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `1`;
    The id of the event,
    BECAUSE one event is read.

-   RESULT: event; TYPE: [[TYPE:Event]], [[EventPublic]];
    The full event for operators, or the public event for attendees,
    BECAUSE attendees see no configuration.

ENDPOINT: event-create
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:administrator-events]]
-   OPERATION:   publish
-   LOCATOR:     `event/create`

Creates an event in state planning,
BECAUSE the administrator creates the events in the user interface.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: draft; TYPE: [[EventDraft]]; ARITY: `1`;
    The settings of the new event,
    BECAUSE the event starts configured.

-   RESULT: event; TYPE: [[TYPE:Event]];
    The created event,
    BECAUSE the client continues with its identity.

ENDPOINT: event-update
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:moderator-steer-presenter]], [[PERMISSION:presenter-confirm-alert]],
                 [[PERMISSION:manager-configure-event]], [[PERMISSION:administrator-events]]
-   OPERATION:   publish
-   LOCATOR:     `event/update`

Changes the settings of an event, except its state, and propagates them to the connected clients,
BECAUSE configuration changes take effect live ([[REQUIREMENT:config-propagation]]).

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the permitted changes depend on the role.

-   ARGUMENT: event; TYPE: [[TYPE:Event]]; ARITY: `1`;
    The changed event with its unchanged `version`,
    BECAUSE concurrent changes are detected.

-   RESULT: event; TYPE: [[TYPE:Event]];
    The updated event,
    BECAUSE the client continues with its new version.

ENDPOINT: event-delete
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-delete-event]], [[PERMISSION:administrator-events]]
-   OPERATION:   publish
-   LOCATOR:     `event/delete`

Deletes an event with all its entities, refusing an event in state published or running,
BECAUSE a finished and exported event is removed entirely ([[SCENARIO:configure-event-delete]]).

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: event; TYPE: [[TYPE:Event]]; ARITY: `1`;
    The event with its unchanged `version`,
    BECAUSE concurrent changes are detected.

ENDPOINT: event-transition
--------------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-run-event]], [[PERMISSION:administrator-events]]
-   OPERATION:   publish
-   LOCATOR:     `event/transition`

Moves an event through its lifecycle, where `finish` runs the anonymization ([[RULE:anonymize]]),
BECAUSE publishing, starting, and finishing are deliberate decisions of the manager.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: event; TYPE: [[TYPE:Event]]; ARITY: `1`;
    The event with its unchanged `version`,
    BECAUSE concurrent changes are detected.

-   ARGUMENT: transition; TYPE: [[EventTransition]]; ARITY: `1`;
    The transition to perform,
    BECAUSE the lifecycle permits only defined moves.

-   RESULT: event; TYPE: [[TYPE:Event]];
    The event in its new state,
    BECAUSE the client continues with it.

ENDPOINT: event-export
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-configure-event]], [[PERMISSION:administrator-events]]
-   OPERATION:   publish
-   LOCATOR:     `event/export`

Serializes an event with its tags, agenda, channels, resources, and provider parameters as YAML, without any
personal data,
BECAUSE recurring events are created from a previous one ([[REQUIREMENT:event-portability]]).

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `1`;
    The id of the event,
    BECAUSE one event is exported.

-   RESULT: yaml; TYPE: `text`;
    The YAML serialization of the event,
    BECAUSE the manager downloads it as a file.

ENDPOINT: event-import
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:administrator-events]]
-   OPERATION:   publish
-   LOCATOR:     `event/import`

Creates an event in state planning from a YAML serialization of [[ENDPOINT:event-export]], rejecting unknown providers,
BECAUSE the administrator creates recurring events from a previous one.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: yaml; TYPE: `text`; ARITY: `1`;
    The YAML serialization of the event,
    BECAUSE the administrator uploads it as a file.

-   RESULT: event; TYPE: [[TYPE:Event]];
    The created event,
    BECAUSE the client continues with its identity.

ENDPOINT: agenda-list
---------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:attendee-follow-agenda]], [[PERMISSION:moderator-follow-agenda]],
                 [[PERMISSION:presenter-follow-agenda]], [[PERMISSION:manager-agenda]], [[PERMISSION:administrator-agenda]]
-   OPERATION:   publish
-   LOCATOR:     `agenda/list`

Lists the agenda points of an event,
BECAUSE the agenda is shown in its order.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `1`;
    The id of the event,
    BECAUSE the agenda belongs to one event.

-   RESULT: agenda; TYPE: [[TYPE:AgendaPoint]]; ARITY: `0..n`;
    The agenda points of the event,
    BECAUSE the client orders them by `orderPosition`.

ENDPOINT: agenda-create
-----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-agenda]], [[PERMISSION:administrator-agenda]]
-   OPERATION:   publish
-   LOCATOR:     `agenda/create`

Creates an agenda point,
BECAUSE the manager curates the agenda.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: draft; TYPE: [[AgendaPointDraft]]; ARITY: `1`;
    The new agenda point,
    BECAUSE the server assigns its identity.

-   RESULT: agendaPoint; TYPE: [[TYPE:AgendaPoint]];
    The created agenda point,
    BECAUSE the client continues with it.

ENDPOINT: agenda-update
-----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-agenda]], [[PERMISSION:administrator-agenda]]
-   OPERATION:   publish
-   LOCATOR:     `agenda/update`

Changes an agenda point,
BECAUSE the manager curates the agenda.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: agendaPoint; TYPE: [[TYPE:AgendaPoint]]; ARITY: `1`;
    The changed agenda point with its unchanged `version`,
    BECAUSE concurrent changes are detected.

-   RESULT: agendaPoint; TYPE: [[TYPE:AgendaPoint]];
    The updated agenda point,
    BECAUSE the client continues with its new version.

ENDPOINT: agenda-delete
-----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-agenda]], [[PERMISSION:administrator-agenda]]
-   OPERATION:   publish
-   LOCATOR:     `agenda/delete`

Deletes an agenda point,
BECAUSE the manager curates the agenda.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: agendaPoint; TYPE: [[TYPE:AgendaPoint]]; ARITY: `1`;
    The agenda point with its unchanged `version`,
    BECAUSE concurrent changes are detected.

ENDPOINT: tag-list
------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:attendee-use-tags]], [[PERMISSION:moderator-use-tags]], [[PERMISSION:presenter-read-tags]],
                 [[PERMISSION:manager-tags]], [[PERMISSION:administrator-tags]]
-   OPERATION:   publish
-   LOCATOR:     `tag/list`

Lists the question tags of an event the caller may use,
BECAUSE questions are tagged from this vocabulary.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE attendees see the public tags only.

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `1`;
    The id of the event,
    BECAUSE the tags belong to one event.

-   RESULT: tags; TYPE: [[TYPE:QuestionTag]]; ARITY: `0..n`;
    The usable tags,
    BECAUSE the client offers them.

ENDPOINT: tag-create
--------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-tags]], [[PERMISSION:administrator-tags]]
-   OPERATION:   publish
-   LOCATOR:     `tag/create`

Creates a question tag,
BECAUSE the manager curates the tag vocabulary.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: draft; TYPE: [[QuestionTagDraft]]; ARITY: `1`;
    The new tag,
    BECAUSE the server assigns its identity.

-   RESULT: tag; TYPE: [[TYPE:QuestionTag]];
    The created tag,
    BECAUSE the client continues with it.

ENDPOINT: tag-update
--------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-tags]], [[PERMISSION:administrator-tags]]
-   OPERATION:   publish
-   LOCATOR:     `tag/update`

Changes a question tag,
BECAUSE the manager curates the tag vocabulary.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: tag; TYPE: [[TYPE:QuestionTag]]; ARITY: `1`;
    The changed tag with its unchanged `version`,
    BECAUSE concurrent changes are detected.

-   RESULT: tag; TYPE: [[TYPE:QuestionTag]];
    The updated tag,
    BECAUSE the client continues with its new version.

ENDPOINT: tag-delete
--------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-tags]], [[PERMISSION:administrator-tags]]
-   OPERATION:   publish
-   LOCATOR:     `tag/delete`

Deletes a question tag and detaches it from all questions and agenda points,
BECAUSE the manager curates the tag vocabulary.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: tag; TYPE: [[TYPE:QuestionTag]]; ARITY: `1`;
    The tag with its unchanged `version`,
    BECAUSE concurrent changes are detected.

ENDPOINT: provider-list
-----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-resources]], [[PERMISSION:administrator-resources]]
-   OPERATION:   publish
-   LOCATOR:     `provider/list`

Lists the configured streaming providers with the keys of their parameters,
BECAUSE resources bind to configured providers only.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   RESULT: providers; TYPE: [[Provider]]; ARITY: `0..n`;
    The configured providers,
    BECAUSE the client offers them for a resource.

ENDPOINT: channel-list
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:attendee-watch-channel]], [[PERMISSION:moderator-watch-channel]],
                 [[PERMISSION:presenter-watch-channel]], [[PERMISSION:manager-channels]],
                 [[PERMISSION:administrator-channels]]
-   OPERATION:   publish
-   LOCATOR:     `channel/list`

Lists the channels of an event with their resources,
BECAUSE the client plays the active resource of the channel the viewer watches.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE attendees see no provider parameters.

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `1`;
    The id of the event,
    BECAUSE the channels belong to one event.

-   RESULT: channels; TYPE: [[TYPE:Channel]]; ARITY: `0..n`;
    The channels of the event,
    BECAUSE the client shows and plays them.

ENDPOINT: channel-create
------------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-channels]], [[PERMISSION:administrator-channels]]
-   OPERATION:   publish
-   LOCATOR:     `channel/create`

Creates a channel, which becomes the default if no other channel of the event is ([[RULE:initial-default]]),
BECAUSE the manager lays out the channels.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: draft; TYPE: [[ChannelDraft]]; ARITY: `1`;
    The new channel,
    BECAUSE the server assigns its identity.

-   RESULT: channel; TYPE: [[TYPE:Channel]];
    The created channel,
    BECAUSE the client continues with it.

ENDPOINT: channel-update
------------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-channels]], [[PERMISSION:administrator-channels]]
-   OPERATION:   publish
-   LOCATOR:     `channel/update`

Changes a channel, where marking it as default unmarks the other channels of the event ([[RULE:single-default]]),
BECAUSE the manager chooses the channel every viewer enters the event with.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: channel; TYPE: [[TYPE:Channel]]; ARITY: `1`;
    The changed channel with its unchanged `version`,
    BECAUSE concurrent changes are detected.

-   RESULT: channel; TYPE: [[TYPE:Channel]];
    The updated channel,
    BECAUSE the client continues with its new version.

ENDPOINT: channel-delete
------------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-channels]], [[PERMISSION:administrator-channels]]
-   OPERATION:   publish
-   LOCATOR:     `channel/delete`

Deletes a channel with its resources, refusing the default channel while another one exists ([[RULE:single-default]]),
BECAUSE the manager lays out the channels, while the clients watching the deleted channel fall back to the default one
([[RULE:initial-channel]]).

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: channel; TYPE: [[TYPE:Channel]]; ARITY: `1`;
    The channel with its unchanged `version`,
    BECAUSE concurrent changes are detected.

ENDPOINT: resource-create
-------------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:administrator-resources]]
-   OPERATION:   publish
-   LOCATOR:     `resource/create`

Creates a resource of a configured provider, which becomes active if no other resource of the channel is
([[RULE:initial-resource]]),
BECAUSE the administrator binds the channels to the streaming providers.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: draft; TYPE: [[ResourceDraft]]; ARITY: `1`;
    The new resource,
    BECAUSE the server assigns its identity.

-   RESULT: resource; TYPE: [[TYPE:Resource]];
    The created resource,
    BECAUSE the client continues with it.

ENDPOINT: resource-update
-------------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-resources]], [[PERMISSION:administrator-resources]]
-   OPERATION:   publish
-   LOCATOR:     `resource/update`

Changes a resource, where activating it deactivates the other resources of the channel ([[RULE:single-resource]]),
BECAUSE the manager switches the streaming provider live ([[SCENARIO:switch-provider-failover]]).

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE a manager may only change the activation.

-   ARGUMENT: resource; TYPE: [[TYPE:Resource]]; ARITY: `1`;
    The changed resource with its unchanged `version`,
    BECAUSE concurrent changes are detected.

-   RESULT: resource; TYPE: [[TYPE:Resource]];
    The updated resource,
    BECAUSE the client continues with its new version.

ENDPOINT: resource-delete
-------------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:administrator-resources]]
-   OPERATION:   publish
-   LOCATOR:     `resource/delete`

Deletes a resource with its parameters, refusing the active resource while another one exists ([[RULE:single-resource]]),
BECAUSE the administrator binds the channels to the streaming providers.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: resource; TYPE: [[TYPE:Resource]]; ARITY: `1`;
    The resource with its unchanged `version`,
    BECAUSE concurrent changes are detected.

ENDPOINT: param-create
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:administrator-params]]
-   OPERATION:   publish
-   LOCATOR:     `param/create`

Creates a provider parameter of a resource for a key of the URL template of its provider,
BECAUSE the administrator supplies the values a provider needs.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: draft; TYPE: [[ResourceProviderParamDraft]]; ARITY: `1`;
    The new parameter,
    BECAUSE it is identified by resource, provider, and key.

-   RESULT: param; TYPE: [[TYPE:ResourceProviderParam]];
    The created parameter,
    BECAUSE the client continues with it.

ENDPOINT: param-update
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:administrator-params]]
-   OPERATION:   publish
-   LOCATOR:     `param/update`

Changes the value of a provider parameter,
BECAUSE the administrator supplies the values a provider needs.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: param; TYPE: [[TYPE:ResourceProviderParam]]; ARITY: `1`;
    The changed parameter with its unchanged `version`,
    BECAUSE concurrent changes are detected.

-   RESULT: param; TYPE: [[TYPE:ResourceProviderParam]];
    The updated parameter,
    BECAUSE the client continues with its new version.

ENDPOINT: param-delete
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:administrator-params]]
-   OPERATION:   publish
-   LOCATOR:     `param/delete`

Deletes a provider parameter,
BECAUSE the administrator maintains the values a provider needs.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: param; TYPE: [[TYPE:ResourceProviderParam]]; ARITY: `1`;
    The parameter with its unchanged `version`,
    BECAUSE concurrent changes are detected.

ENDPOINT: user-list
-------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-access-list]], [[PERMISSION:administrator-users]]
-   OPERATION:   publish
-   LOCATOR:     `user/list`

Lists the users of an event with their roles,
BECAUSE the manager maintains the access list and the roles.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `1`;
    The id of the event,
    BECAUSE the users belong to one event.

-   RESULT: users; TYPE: [[TYPE:User]]; ARITY: `0..n`;
    The users of the event,
    BECAUSE the client shows the access list.

ENDPOINT: user-create
---------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-access-list]], [[PERMISSION:administrator-users]]
-   OPERATION:   publish
-   LOCATOR:     `user/create`

Adds a user to the access list of an event, refusing an email already on it,
BECAUSE the manager invites attendees by email.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: draft; TYPE: [[UserDraft]]; ARITY: `1`;
    The new user,
    BECAUSE the server assigns its identity.

-   RESULT: user; TYPE: [[TYPE:User]];
    The created user,
    BECAUSE the client continues with it.

ENDPOINT: user-update
---------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-access-list]], [[PERMISSION:administrator-users]]
-   OPERATION:   publish
-   LOCATOR:     `user/update`

Changes the email address or the name of a user,
BECAUSE the manager corrects the access list.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: user; TYPE: [[TYPE:User]]; ARITY: `1`;
    The changed user with its unchanged `version`,
    BECAUSE concurrent changes are detected.

-   RESULT: user; TYPE: [[TYPE:User]];
    The updated user,
    BECAUSE the client continues with its new version.

ENDPOINT: user-delete
---------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-access-list]], [[PERMISSION:administrator-users]]
-   OPERATION:   publish
-   LOCATOR:     `user/delete`

Removes a user from the access list of an event, refusing a user still holding a role,
BECAUSE the manager uninvites attendees ([[SCENARIO:configure-event-access]]).

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: user; TYPE: [[TYPE:User]]; ARITY: `1`;
    The user with its unchanged `version`,
    BECAUSE concurrent changes are detected.

ENDPOINT: role-create
---------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-roles]], [[PERMISSION:administrator-roles]]
-   OPERATION:   publish
-   LOCATOR:     `role/create`

Grants a role to a user, refusing the Administrator role ([[RULE:administrator-bootstrap]]),
BECAUSE the manager grants the event roles ([[SCENARIO:configure-event-roles]]).

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: draft; TYPE: [[RoleDraft]]; ARITY: `1`;
    The new role,
    BECAUSE the server assigns its identity.

-   RESULT: role; TYPE: [[TYPE:Role]];
    The granted role,
    BECAUSE the client continues with it.

ENDPOINT: role-delete
---------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-roles]], [[PERMISSION:administrator-roles]]
-   OPERATION:   publish
-   LOCATOR:     `role/delete`

Revokes a role of a user, refusing the Administrator role ([[RULE:administrator-bootstrap]]),
BECAUSE the manager revokes the event roles.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: role; TYPE: [[TYPE:Role]]; ARITY: `1`;
    The role with its unchanged `version`,
    BECAUSE concurrent changes are detected.

ENDPOINT: token-import
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-tokens]], [[PERMISSION:administrator-auth-tokens]]
-   OPERATION:   publish
-   LOCATOR:     `token/import`

Adds the attendees of the sheet of the Event Registration System to the access list and pre-generates their
tokens, reusing the user and the issued token of an email already imported,
BECAUSE repeated imports must not duplicate invitations ([[REQUIREMENT:registration-import]]).

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `1`;
    The id of the event,
    BECAUSE the attendees are invited to one event.

-   ARGUMENT: attendees; TYPE: [[TYPE:Attendee]]; ARITY: `0..n`;
    The attendees of the sheet,
    BECAUSE every row invites one attendee.

-   RESULT: accesses; TYPE: [[Access]]; ARITY: `0..n`;
    The personal accesses of the attendees,
    BECAUSE the client writes them into the returned sheet.

ENDPOINT: message-list
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:attendee-read-message]], [[PERMISSION:attendee-track-own]],
                 [[PERMISSION:moderator-read-messages]], [[PERMISSION:presenter-read-forwarded]],
                 [[PERMISSION:manager-export-messages]], [[PERMISSION:administrator-messages]]
-   OPERATION:   publish
-   LOCATOR:     `message/list`

Lists the messages of an event the role of the caller may read,
BECAUSE every view starts from the current messages.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the readable messages depend on the role.

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `1`;
    The id of the event,
    BECAUSE the messages belong to one event.

-   RESULT: messages; TYPE: [[TYPE:Message]], [[MessagePublic]]; ARITY: `0..n`;
    The readable messages, in the public projection for attendees,
    BECAUSE attendees see no moderation details.

ENDPOINT: message-read
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:attendee-read-message]], [[PERMISSION:attendee-track-own]],
                 [[PERMISSION:moderator-read-messages]], [[PERMISSION:presenter-read-forwarded]],
                 [[PERMISSION:manager-export-messages]], [[PERMISSION:administrator-messages]]
-   OPERATION:   publish
-   LOCATOR:     `message/read`

Reads a single message the role of the caller may read,
BECAUSE an operator re-reads a message announced by a [[Notice]].

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the projection depends on the role.

-   ARGUMENT: messageId; TYPE: `uuid`; ARITY: `1`;
    The id of the message,
    BECAUSE one message is read.

-   RESULT: message; TYPE: [[TYPE:Message]], [[MessagePublic]];
    The message, in the public projection for attendees,
    BECAUSE attendees see no moderation details.

ENDPOINT: message-create
------------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:attendee-send-message]], [[PERMISSION:moderator-author]],
                 [[PERMISSION:administrator-messages]]
-   OPERATION:   publish
-   LOCATOR:     `message/create`

Creates a message in the state the moderation and the sentiment analysis decide ([[RULE:moderation-gate]]),
BECAUSE attendees chat and ask questions and moderators author messages.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the sender and the throttling depend on the session.

-   ARGUMENT: draft; TYPE: [[MessageDraft]]; ARITY: `1`;
    The attributes of the new message,
    BECAUSE the server decides its state and sender.

-   ARGUMENT: text; TYPE: `text`; ARITY: `1`; CONSTRAINT: `1..4000 characters`;
    The original text of the message,
    BECAUSE every message carries a text when created.

-   ARGUMENT: questionTags; TYPE: `uuid`; ARITY: `0..n`;
    The ids of the tags of a question,
    BECAUSE questions are tagged on submission.

-   RESULT: message; TYPE: [[TYPE:Message]], [[MessagePublic]];
    The created message,
    BECAUSE the client shows it at once.

ENDPOINT: message-update
------------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:attendee-edit-own]], [[PERMISSION:moderator-forward]],
                 [[PERMISSION:moderator-move-support]], [[PERMISSION:administrator-messages]]
-   OPERATION:   publish
-   LOCATOR:     `message/update`

Changes the original text, the question tags, the presenter annotation, the ordering, or the type of a message,
where a changed text marks it `significant` and resubmits it where the event moderates it,
BECAUSE attendees correct their messages and moderators curate them.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the permitted changes depend on the role.

-   ARGUMENT: message; TYPE: [[TYPE:Message]]; ARITY: `1`;
    The changed message with its unchanged `version`,
    BECAUSE concurrent changes are detected.

-   RESULT: message; TYPE: [[TYPE:Message]], [[MessagePublic]];
    The updated message,
    BECAUSE the client continues with its new version.

ENDPOINT: message-delete
------------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:attendee-edit-own]], [[PERMISSION:administrator-messages]]
-   OPERATION:   publish
-   LOCATOR:     `message/delete`

Marks a message `deleted` and removes all its texts,
BECAUSE the deleted message keeps its position as a placeholder ([[REQUIREMENT:deleted-placeholder]]).

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: message; TYPE: [[TYPE:Message]]; ARITY: `1`;
    The message with its unchanged `version`,
    BECAUSE concurrent changes are detected.

-   RESULT: message; TYPE: [[TYPE:Message]], [[MessagePublic]];
    The deleted message as placeholder,
    BECAUSE the client keeps its position.

ENDPOINT: message-like
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:attendee-like]], [[PERMISSION:administrator-messages]]
-   OPERATION:   publish
-   LOCATOR:     `message/like`

Adds or revokes the like of the caller on a message and updates its like count,
BECAUSE attendees mark relevant messages ([[REQUIREMENT:likes]]).

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE likes are tracked per user.

-   ARGUMENT: messageId; TYPE: `uuid`; ARITY: `1`;
    The id of the message,
    BECAUSE one message is liked.

-   ARGUMENT: liked; TYPE: `boolean`; ARITY: `1`;
    Whether the caller likes the message,
    BECAUSE the like is revocable.

-   RESULT: message; TYPE: [[TYPE:Message]], [[MessagePublic]];
    The message with its new like count,
    BECAUSE the client shows it.

ENDPOINT: message-transition
----------------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:moderator-decide]], [[PERMISSION:moderator-forward]],
                 [[PERMISSION:moderator-process]], [[PERMISSION:presenter-process]],
                 [[PERMISSION:administrator-messages]]
-   OPERATION:   publish
-   LOCATOR:     `message/transition`

Moves a message through its lifecycle, where `answer` records the answered timestamp,
BECAUSE moderators and presenters decide on and process the messages.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the permitted transitions depend on the role.

-   ARGUMENT: message; TYPE: [[TYPE:Message]]; ARITY: `1`;
    The message with its unchanged `version`,
    BECAUSE concurrent changes are detected.

-   ARGUMENT: transition; TYPE: [[MessageTransition]]; ARITY: `1`;
    The transition to perform,
    BECAUSE the lifecycle permits only defined moves.

-   RESULT: message; TYPE: [[TYPE:Message]];
    The message in its new state,
    BECAUSE the client continues with it.

ENDPOINT: message-export
------------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-export-messages]], [[PERMISSION:administrator-messages]]
-   OPERATION:   publish
-   LOCATOR:     `message/export`

Exports the anonymized messages of a finished event, refusing an event not finished yet,
BECAUSE the organizers keep a record of the interaction ([[REQUIREMENT:export-inputs]]).

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `1`;
    The id of the finished event,
    BECAUSE the export belongs to one event.

-   RESULT: messages; TYPE: [[MessageExport]]; ARITY: `0..n`;
    The exported messages,
    BECAUSE the client writes them into the export file.

ENDPOINT: stats-viewer
----------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:attendee-enter-event]], [[PERMISSION:attendee-watch-anonymously]]
-   OPERATION:   publish
-   LOCATOR:     `stats/viewer`

Records the viewer information of a session or of an anonymous visitor every [[viewerInterval]],
BECAUSE the statistics count the active connections, the viewers per channel, and the audience composition.

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `0..1`;
    The credential of the caller, absent for an anonymous visitor,
    BECAUSE the statistic belongs to the user of the session, if there is one.

-   ARGUMENT: viewer; TYPE: [[Viewer]]; ARITY: `1`;
    The viewer information,
    BECAUSE the client alone knows it.

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `0..1`; CONSTRAINT: `present iff the credential is absent`;
    The id of the event an anonymous visitor watches,
    BECAUSE without a session the report cannot be attributed to an event otherwise.

ENDPOINT: stats-read
--------------------

-   INTERFACE:   [[INTERFACE:client-services]]
-   PERMISSIONS: [[PERMISSION:manager-statistics-event]], [[PERMISSION:manager-statistics-channel]],
                 [[PERMISSION:manager-statistics-user]], [[PERMISSION:administrator-statistics-event]],
                 [[PERMISSION:administrator-statistics-channel]], [[PERMISSION:administrator-statistics-user]]
-   OPERATION:   publish
-   LOCATOR:     `stats/read`

Reads all statistics of an event,
BECAUSE the statistics dashboard shows them ([[SCENARIO:export-data-stats]]).

-   ARGUMENT: cred; TYPE: [[Credential]]; ARITY: `1`;
    The credential of the caller,
    BECAUSE the call is authorized.

-   ARGUMENT: eventId; TYPE: `uuid`; ARITY: `1`;
    The id of the event,
    BECAUSE the statistics belong to one event.

-   RESULT: statistics; TYPE: [[TYPE:Statistics]];
    The statistics of the event,
    BECAUSE the dashboard plots them.

ENDPOINT: event-public
----------------------

-   INTERFACE:   [[INTERFACE:event-topics]]
-   PERMISSIONS: [[PERMISSION:attendee-enter-event]]
-   OPERATION:   subscribe
-   LOCATOR:     `event/{eventId}/public`

The topic of the audience of an event, carrying every change all attendees may see together with its data,
BECAUSE thousands of attendees follow the event without a request.

-   RESULT: change; TYPE: [[PublicChange]]; ARITY: `*`;
    The public changes of the event,
    BECAUSE the client applies them live.

ENDPOINT: event-operator
------------------------

-   INTERFACE:   [[INTERFACE:event-topics]]
-   PERMISSIONS: [[PERMISSION:moderator-enter-event]], [[PERMISSION:presenter-enter-event]],
                 [[PERMISSION:manager-configure-event]], [[PERMISSION:administrator-events]]
-   OPERATION:   subscribe
-   LOCATOR:     `event/{eventId}/operator`

The topic of the managers, moderators, and presenters of an event, carrying a notice of every change only they may see,
BECAUSE operators re-read restricted changes through an authorized call.

-   RESULT: notice; TYPE: [[Notice]]; ARITY: `*`;
    The notices of the event,
    BECAUSE the client re-reads the changed data.

ENDPOINT: event-session
-----------------------

-   INTERFACE:   [[INTERFACE:event-topics]]
-   PERMISSIONS: [[PERMISSION:attendee-enter-event]]
-   OPERATION:   subscribe
-   LOCATOR:     `event/{eventId}/session/{sessionId}`

The topic of a single session, carrying a notice of every change only this session may see,
BECAUSE an attendee re-reads its own pending messages and learns about the closing of its session.

-   RESULT: notice; TYPE: [[Notice]]; ARITY: `*`;
    The notices of the session,
    BECAUSE the client re-reads the changed data or ends the session.
