---
Created:  2026-08-30 00:49
Modified: 2026-12-21 15:02
---

APIS: Interface Model (IM)
==========================

INTERFACE: Server Command Line {{server-cli}}
---------------------------------------------

-   KIND:      CLI
-   LOCATION:  `broadcast-server`
-   CONSUMERS: [[PERSONA:manager]]

The command-line program starting the server process of the service
layer, which resolves its runtime parameters from the layered
configuration of built-in defaults, an optional YAML configuration file,
`BROADCAST_*` environment variables, and the command-line options (in
increasing precedence), BECAUSE the administrator and the deployment
automation have to start the very same server with different parameters
per environment without changing any file.

INTERFACE: Client Services {{client-services}}
----------------------------------------------

-   KIND:      MQTT
-   LOCATION:  `wss://<host>/pr/api/client/`
-   CONSUMERS: [[PERSONA:attendee]], [[PERSONA:moderator-chat]], [[PERSONA:moderator-qa]], [[PERSONA:presenter]],
               [[PERSONA:manager]]

The request/response services the server provides to the web client over
MQTT, where the client publishes a request and receives exactly one
response or one error, BECAUSE every read and every change of the event
state has to pass the authorization of the server.

Every entity type exchanged through the services carries the attributes
of its data-model entity under the same names, with every `datetime` as
an ISO-8601 string, every relation of arity `1` or `0..1` as an id field
named `<relation>Id`, every relation of arity `0..n` on both sides as a
list of ids, the id of the entity owning it by a composition as an id
field named `<owner>Id`, and the optimistic-locking counter `version`,
which an update or delete has to echo unchanged.

INTERFACE: Event Topics {{event-topics}}
----------------------------------------

-   KIND:      MQTT
-   LOCATION:  `wss://<host>/pr/api/client/`
-   CONSUMERS: [[PERSONA:attendee]], [[PERSONA:moderator-chat]], [[PERSONA:moderator-qa]], [[PERSONA:presenter]],
               [[PERSONA:manager]]

The per-event topics the server pushes live changes on, where a change
every attendee may see is pushed with its data and a change only some
sessions may see is pushed as a data-less notice which the receiver
answers by re-reading through the [[INTERFACE:client-services]],
BECAUSE thousands of attendees follow a public change without a request
while a restricted change never leaves the authorization of the server.
