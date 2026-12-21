/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import MQTT, { type MqttClient }     from "mqtt"
import MQTTp, { type Service as Svc, type Event } from "mqtt-plus"
import { nanoid }                    from "nanoid"
import type { API }                  from "broadcast-common"
import Log, { type LogLevel }        from "./app-log.js"

/*  the typed MQTT+ API contract consumed by this client: the services and
    events of the shared contract (see "broadcast-common"), wrapped into
    their MQTT+ brands  */
type Endpoints =
    { [ K in keyof API.Services ]: Svc<API.Services[K]> } &
    { [ K in keyof API.Events ]:   Event<API.Events[K]> }

/*  a subscription to a topic, cancelled by its destruction  */
export type Subscription = { destroy: () => Promise<void> }

/*  the messaging/service layer, bridging the application to the MQTT broker
    via MQTT.js (low-level transport) and MQTT+ (high-level patterns)  */
export default class Service {
    private mqtt: MqttClient       | null = null
    private api:  MQTTp<Endpoints> | null = null

    constructor (
        private log:    Log,
        private url:    string,
        private online: (online: boolean) => void
    ) {}

    /*  establish the connection to the MQTT broker  */
    async connect (): Promise<void> {
        /*  determine connect information from MQTT URL  */
        const url = new URL(this.url)
        const username    = url.username; url.username = ""
        const password    = url.password; url.password = ""
        const pathname    = url.pathname; url.pathname = ""
        const topicPrefix = (url.searchParams.get("topic") ?? "").replace(/^\//, "").replace(/\/$/, "")
        url.search = ""

        /*  establish the low-level MQTT.js transport connection  */
        this.log.write("info", `connecting to MQTT broker at ${this.url}`)
        const mqtt = MQTT.connect(this.url, {
            clientId: `broadcast-client-${nanoid()}`,
            path: pathname,
            ...(username !== undefined && username !== "" ? { username } : {}),
            ...(password !== undefined && password !== "" ? { password } : {}),
            rejectUnauthorized: false,
            wsOptions: { rejectUnauthorized: false },
            log: (...args: any[]) => {
                const msg = args.map((a) =>
                    typeof a === "string" ? a : JSON.stringify(a)
                ).join(" ")
                this.log.write("debug", `MQTT: ${msg}`)
            }

        })
        await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(() => {
                mqtt.off("error", onError)
                mqtt.off("connect", onConnect)
                mqtt.end(true)
                reject(new Error("timeout of 10000ms while connecting to MQTT broker"))
            }, 10 * 1000)
            const onConnect = () => {
                clearTimeout(timer)
                mqtt.off("error", onError)
                resolve()
            }
            const onError = (err: Error) => {
                clearTimeout(timer)
                mqtt.off("connect", onConnect)
                reject(err)
            }
            mqtt.on("error",   onError)
            mqtt.on("connect", onConnect)
        })
        this.mqtt = mqtt
        this.log.write("info", `connected to MQTT broker at ${this.url}`)

        /*  observe MQTT broker connection situation, reporting a failed
            real-time connection to the user (SPEC-SP websocket-passage)  */
        mqtt.on("reconnect", () => {
            this.log.write("info", "reconnecting to MQTT broker")
        })
        mqtt.on("connect", () => {
            this.log.write("info", "reconnected to MQTT broker")
            this.online(true)
        })
        mqtt.on("offline", () => {
            this.log.write("warning", "disconnected from MQTT broker (now offline)")
            this.online(false)
        })
        mqtt.on("close", () => {
            this.log.write("warning", "connection to MQTT broker closed")
            this.online(false)
        })
        mqtt.on("disconnect", () => {
            this.log.write("warning", "disconnected from MQTT broker (by broker request)")
            this.online(false)
        })
        mqtt.on("error", (err: Error) => {
            this.log.write("error", `MQTT broker connection error: ${err.message}`)
        })

        /*  establish the high-level MQTT+ API layer  */
        this.log.write("info", "enabling MQTT+ service")
        const prefix    = topicPrefix === "" ? "" : `${topicPrefix}/`
        const prefixRe  = topicPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        const prefixReP = topicPrefix === "" ? "" : `${prefixRe}\\/`
        const topicRe   = new RegExp(`^${prefixReP}(?:backend|frontend)\\/([^/]+)\\/([^/]+)\\/([^/]+)$`)

        /*  map the contract names onto the topic scheme of the Junction
            broker ACL: events to the clients under "frontend/<name>", service
            calls to the server under "backend/<name>", where the name has to
            be a single topic level, so its slashes become dots, while the
            shared-subscription prefix MQTT+ puts in front of it stays first  */
        const side = (protocol: string) => protocol === "event-emission" ? "frontend" : "backend"
        const api = new MQTTp<Endpoints>(mqtt, {
            timeout: 10 * 1000,
            codec:   "json",
            topicMake: (name, protocol, peerId) => {
                const m     = name.match(/^(?<share>\$share\/[^/]+\/)?(?<base>.+)$/)!
                const share = m.groups!.share ?? ""
                const base  = m.groups!.base.replaceAll("/", ".")
                return `${share}${prefix}${side(protocol)}/${base}/${protocol}/${peerId ?? "any"}`
            },
            topicMatch: (topic) => {
                const m = topic.match(topicRe)
                return m ? {
                    name: m[1].replaceAll(".", "/"),
                    operation: m[2],
                    peerId: m[3] === "any" ? undefined : m[3]
                } : null
            }
        })
        this.api = api
        api.on("log", async (log) => {
            const level = log.level as LogLevel
            if (this.log.enabled(level)) {
                await log.resolve()
                this.log.write(level, `MQTT+: ${log.msg}`)
            }
        })
        this.online(true)
    }

    /*  internal helper: ensure the API layer is available  */
    private require (): MQTTp<Endpoints> {
        if (this.api === null)
            throw new Error("not connected to MQTT broker")
        return this.api
    }

    /*  call a service of the server  */
    async call<K extends keyof API.Services> (name: K, ...params: Parameters<API.Services[K]>): Promise<ReturnType<API.Services[K]>> {
        this.log.write("debug", `call: ${name}`)
        return this.require().call({ name: name as never, params: params as never }) as Promise<ReturnType<API.Services[K]>>
    }

    /*  subscribe to the public changes of an event  */
    async onPublic (eventId: string, callback: (change: API.PublicChange) => void): Promise<Subscription> {
        return this.require().event(`event/${eventId}/public`, (change: API.PublicChange) => { callback(change) })
    }

    /*  subscribe to the operator notices of an event  */
    async onOperator (eventId: string, callback: (notice: API.Notice) => void): Promise<Subscription> {
        return this.require().event(`event/${eventId}/operator`, (notice: API.Notice) => { callback(notice) })
    }

    /*  subscribe to the notices of a session  */
    async onSession (eventId: string, sessionId: string, callback: (notice: API.Notice) => void): Promise<Subscription> {
        return this.require().event(`event/${eventId}/session/${sessionId}`, (notice: API.Notice) => { callback(notice) })
    }

    /*  gracefully tear down the API layer and close the broker connection  */
    async disconnect (): Promise<void> {
        if (this.api !== null) {
            await this.api.destroy()
            this.api = null
            this.log.write("info", "disabled MQTT+ service")
        }
        if (this.mqtt !== null) {
            await this.mqtt.endAsync(true)
            this.mqtt = null
            this.log.write("info", "disconnected from MQTT broker")
        }
    }
}

