/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import { and, asc, count, countDistinct, eq, gt, sql } from "drizzle-orm"
import * as schema               from "./app-db-ddl.js"
import type { Draft, EventStatistic } from "./app-db-types.js"
import type { Session }          from "./app-db-auth.js"
import type DB                   from "./app-db-dao.js"

/*  the Data Access Object (DAO) of the SPEC-DM entity EventStatistic
    (SPEC-DM-eventstatistic): a periodic snapshot of the event-wide counts.
    It is one of the DAO modules of the persistence layer "app-db-dao.ts",
    whose core provides the connection, the authorization, and the shared
    helpers.  */
export class EventStatisticDAO {
    constructor (
        protected core: DB
    ) {}

    /*  record a new event statistics snapshot  */
    async create (session: Session, draft: Draft<EventStatistic>): Promise<EventStatistic> {
        const db = this.core.require()

        /*  authorize the creation on the draft  */
        await this.core.authorize(session, "create", "EventStatistic", draft)

        /*  store the draft  */
        const [ row ] = await db.insert(schema.eventStatistics).values(draft).returning()
        return row
    }

    /*  capture a snapshot of the event-wide counts (SPEC-FR stats-snapshots,
        debug-stats), unless one was captured within the interval already:
        the workers serialize on a transaction-scoped advisory lock of the
        event, so exactly one of them captures it per interval. The
        connections are the users which reported their viewer information
        within the window (see "stats/viewer" in "app-api.ts").  */
    async snapshot (session: Session, eventId: string, interval: number, window: number): Promise<EventStatistic | undefined> {
        const db = this.core.require()

        /*  authorize the creation on the draft  */
        await this.core.authorize(session, "create", "EventStatistic", { eventId })

        /*  bundle multiple operations into a single transaction  */
        return db.transaction(async (tx) => {
            /*  serialize the workers on the event  */
            await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${eventId}))`)

            /*  skip the snapshot if another worker captured one within the interval  */
            const recent = await tx.query.eventStatistics.findFirst({
                where: and(
                    eq(schema.eventStatistics.eventId, eventId),
                    gt(schema.eventStatistics.timestamp, new Date(Date.now() - interval)))
            })
            if (recent !== undefined)
                return

            /*  count the authorization tokens cumulatively: every token was
                issued, a used one was sent before unless pre-generated for the
                event, i.e. without an expiry (SPEC-SM consume-automatic)  */
            const t = schema.authorizationTokens
            const [ tokens ] = await tx
                .select({
                    issued: count(),
                    sent:   count(sql`CASE WHEN ${t.state} = 'sent' OR (${t.state} = 'used' AND ${t.validUntil} IS NOT NULL) THEN 1 END`),
                    used:   count(sql`CASE WHEN ${t.state} = 'used' THEN 1 END`)
                })
                .from(t)
                .where(eq(t.eventId, eventId))

            /*  count the sessions and the connections  */
            const [ sessions ] = await tx
                .select({ n: count() })
                .from(schema.sessionTokens)
                .where(eq(schema.sessionTokens.eventId, eventId))
            const [ connections ] = await tx
                .select({ n: countDistinct(schema.userStatistics.userId) })
                .from(schema.userStatistics)
                .where(and(
                    eq(schema.userStatistics.eventId, eventId),
                    gt(schema.userStatistics.timestamp, new Date(Date.now() - window))))

            /*  store the snapshot  */
            const [ row ] = await tx.insert(schema.eventStatistics).values({
                eventId,
                numberOfIssuedAuthTokens: tokens.issued,
                numberOfSentAuthTokens:   tokens.sent,
                numberOfUsedAuthTokens:   tokens.used,
                numberOfSessionTokens:    sessions.n,
                numberOfConnections:      connections.n
            }).returning()
            return row
        })
    }

    /*  list the statistics snapshots of an event over time  */
    async list (session: Session, eventId: string): Promise<EventStatistic[]> {
        const db   = this.core.require()

        /*  load the candidate rows  */
        const rows = await db.query.eventStatistics.findMany({
            where:   eq(schema.eventStatistics.eventId, eventId),
            orderBy: asc(schema.eventStatistics.timestamp)
        })

        /*  reduce to the rows the session may read  */
        return this.core.readable(session, "EventStatistic", rows)
    }

    /*  prune an event statistics snapshot  */
    async delete (session: Session, statistic: EventStatistic): Promise<void> {
        const db  = this.core.require()
        const id  = statistic.eventStatisticId

        /*  load the stored row  */
        const row = this.core.found(await db.query.eventStatistics.findFirst({ where: eq(schema.eventStatistics.eventStatisticId, id) }), "EventStatistic", id)

        /*  authorize the deletion on the stored row  */
        await this.core.authorize(session, "delete", "EventStatistic", row)

        /*  delete the row, version-checked (optimistic locking)  */
        const [ stored ] = await db
            .delete(schema.eventStatistics)
            .where(and(eq(schema.eventStatistics.eventStatisticId, id), eq(schema.eventStatistics.version, statistic.version)))
            .returning({ eventStatisticId: schema.eventStatistics.eventStatisticId })
        this.core.stored(stored, "EventStatistic", id)
    }
}

