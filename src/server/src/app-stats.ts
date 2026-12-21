/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import { API }                       from "broadcast-common"
import Log                           from "./app-log.js"
import type DB                       from "./app-db-dao.js"
import type Auth                     from "./app-auth.js"

/*  the interval (in milliseconds) of the statistics snapshots (SPEC-FR stats-snapshots)  */
const snapshotInterval = 5 * 60 * 1000

/*  the interval (in milliseconds) in which every worker checks for due
    snapshots, a fraction of the snapshot interval to keep its cadence  */
const checkInterval = 30 * 1000

/*  the window (in milliseconds) within which a client must have reported
    its viewer information to count as connected: its report interval plus
    a grace period for the network latency  */
const connectionWindow = API.viewerInterval + 60 * 1000

/*  the statistics module (SPEC-FV statistics) with its scheduler (SPEC-CO
    stats-scheduler): every worker checks the running events periodically,
    while the snapshot itself is serialized across the workers by the
    database, so each running event receives exactly one event snapshot and
    one snapshot per channel every five minutes, independent of any user
    activity  */
export default class Stats {
    private timer: ReturnType<typeof setInterval> | null = null

    constructor (
        private log:    Log,
        private db:     DB,
        private auth:   Auth,
        private notify: (eventId: string) => void
    ) {}

    /*  capture the due snapshots of all running events  */
    private async capture (): Promise<void> {
        const system = this.auth.system()
        const events = await this.db.event.list(system)
        for (const event of events.filter((e) => e.state === "running")) {
            const statistic = await this.db.eventStatistic.snapshot(system, event.eventId,
                snapshotInterval - checkInterval, connectionWindow)
            if (statistic === undefined)
                continue
            await this.db.channelStatistic.snapshot(system, event.eventId, API.viewerInterval)
            this.log.write("debug", `stats: captured snapshot of event "${event.eventId}"`)
            this.notify(event.eventId)
        }
    }

    /*  start the scheduler  */
    start (): void {
        this.timer = setInterval(() => {
            this.capture().catch((err: unknown) => {
                this.log.write("error", `stats: failed to capture snapshots: ${err instanceof Error ? err.message : String(err)}`)
            })
        }, checkInterval)
        this.timer.unref()
    }

    /*  stop the scheduler  */
    stop (): void {
        if (this.timer !== null) {
            clearInterval(this.timer)
            this.timer = null
        }
    }
}

