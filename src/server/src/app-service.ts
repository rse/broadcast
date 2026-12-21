/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import MQTT, { type MqttClient }     from "mqtt"
import MQTTp, { type Service as Svc, type Event } from "mqtt-plus"
import { JunctionBackend }           from "@rse/junction"
import type { API }                  from "broadcast-common"
import Log, { type LogLevel }        from "./app-log.js"
import { redactUrl }                 from "./app-config.js"
import { nanoid }                    from "nanoid"

/*  a function type answering asynchronously, as the service handlers do  */
type Async<F> = F extends (...args: infer P) => infer R ? (...args: P) => Promise<R> : never

/*  the typed MQTT+ API contract provided by this server: the services and
    events of the shared contract (see "broadcast-common"), wrapped into
    their MQTT+ brands  */
export type Endpoints =
    { [ K in keyof API.Services ]: Svc<Async<API.Services[K]>> } &
    { [ K in keyof API.Events ]:   Event<API.Events[K]> }

/*  the messaging/service layer, bridging the application to the MQTT broker
    via MQTT.js (low-level transport) and MQTT+ (high-level patterns)  */
export default class Service {
    private mqtt:    MqttClient       | null = null
    private api:     MQTTp<Endpoints> | null = null
    private backend: JunctionBackend  | null = null

    constructor (
        private log:       Log,
        private url:       string,
        private directory: string,
        private ttl:       number,
        private watch:     boolean
    ) {}

    /*  establish the connection to the MQTT broker and provide all services  */
    async connect (): Promise<void> {
        /*  determine connect information from MQTT URL  */
        const url = new URL(this.url)
        const username    = url.username; url.username = ""
        const password    = url.password; url.password = ""
        const pathname    = url.pathname; url.pathname = ""
        const topicPrefix = (url.searchParams.get("topic") ?? "").replace(/^\//, "").replace(/\/$/, "")
        url.search = ""

        /*  establish the low-level MQTT.js transport connection  */
        this.log.write("info", `connecting to MQTT broker at ${redactUrl(this.url)}`)
        const mqtt = MQTT.connect(this.url, {
            clientId: `broadcast-server-${nanoid()}`,
            path: pathname,
            keepalive: 30,
            reconnectPeriod: 1000,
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
            const timeout = 10 * 1000
            let lastError: Error | null = null
            const timer = setTimeout(() => {
                mqtt.off("error", onError)
                mqtt.off("connect", onConnect)
                mqtt.end(true)
                const reason = lastError === null ? "" : ` (last error: ${lastError.message})`
                reject(new Error(`timeout of ${timeout}ms while connecting to MQTT broker${reason}`))
            }, timeout)
            const onConnect = () => {
                clearTimeout(timer)
                mqtt.off("error", onError)
                resolve()
            }

            /*  tolerate errors until the timeout, as the MQTT.js reconnect
                retries while the broker is still not available  */
            const onError = (err: Error) => {
                lastError = err
                this.log.write("warning", `MQTT broker connection error (retrying): ${err.message}`)
            }
            mqtt.on("error",   onError)
            mqtt.on("connect", onConnect)
        })
        this.mqtt = mqtt
        this.log.write("info", `connected to MQTT broker at ${redactUrl(this.url)}`)

        /*  observe MQTT broker connection situation  */
        mqtt.on("reconnect", () => {
            this.log.write("info", "reconnecting to MQTT broker")
        })
        mqtt.on("connect", () => {
            this.log.write("info", "reconnected to MQTT broker")
        })
        mqtt.on("offline", () => {
            this.log.write("warning", "disconnected from MQTT broker (now offline)")
        })
        mqtt.on("close", () => {
            this.log.write("warning", "connection to MQTT broker closed")
        })
        mqtt.on("disconnect", () => {
            this.log.write("warning", "disconnected from MQTT broker (by broker request)")
        })
        mqtt.on("error", (err: Error) => {
            this.log.write("error", `MQTT broker connection error: ${err.message}`)
        })

        /*  establish the high-level MQTT+ API layer  */
        /*  enabling MQTT+ facility  */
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
            share:   "backend",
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
            /*  demote the per-message MQTT+ traffic, which otherwise floods
                the info level, e.g. with every chunk of a fetched resource  */
            const level = (log.level === "info" ? "debug" : log.level) as LogLevel
            if (this.log.enabled(level)) {
                await log.resolve()
                this.log.write(level, `MQTT+: ${log.msg}`)
            }
        })

        /*  provide the static client content via the Junction backend
            (re-using its "backend/fetch" serving, so a Junction frontend can
            fetch it), driving its filesystem watcher in the one watching
            worker, as the frontend caches the fetched content until the
            watcher reports its change  */
        this.log.write("info", `serving static content from ${this.directory} via Junction`)
        const level = this.log.getLevel()
        const backend = new JunctionBackend({
            directory: this.directory,
            mqtt,
            topic:     topicPrefix,
            logLevel:  level === "warning" ? "warn" : level,
            logSink:   (record) => {
                /*  demote the per-message MQTT+ traffic of Junction as well,
                    which Junction itself logs at the info level up to 0.9.11  */
                const level = record.level === "warn" ? "warning" :
                    record.level === "info" && record.msg.startsWith("MQTT+:") ? "debug" : record.level
                if (this.log.enabled(level))
                    this.log.write(level, `junction: ${record.msg}`)
            },
            watch:     this.watch,
            ttl:       this.ttl,

            /*  report no change of a source map, whose immediate re-fetch by
                the frontend is large and only serves debugging  */
            exclude:   [ "**/*.map" ],
            timeout:   10 * 1000,
            codec:     "json",
            share:     "broadcast"
        })
        await backend.start()
        this.backend = backend
    }

    /*  the established high-level MQTT+ API layer, on which the business
        services are provided (see "app-api.ts")  */
    endpoints (): MQTTp<Endpoints> {
        if (this.api === null)
            throw new Error("messaging layer not connected")
        return this.api
    }

    /*  gracefully tear down the API layer and close the broker connection  */
    async disconnect (): Promise<void> {
        if (this.backend !== null) {
            await this.backend.stop()
            this.backend = null
            this.log.write("info", "stopped serving static content via Junction")
        }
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
