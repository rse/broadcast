/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import { and, asc, eq }          from "drizzle-orm"
import * as schema               from "./app-db-ddl.js"
import type { Draft, UserStatistic } from "./app-db-types.js"
import type { Session }          from "./app-db-auth.js"
import type DB                   from "./app-db-dao.js"

/*  the Data Access Object (DAO) of the SPEC-DM entity UserStatistic
    (SPEC-DM-userstatistic): the viewer information of a user or an
    anonymous visitor of an event, retained unlinked after the event
    finishes. It is one of the DAO modules of the persistence layer
    "app-db-dao.ts", whose core provides the connection, the authorization,
    and the shared helpers.  */
export class UserStatisticDAO {
    constructor (
        protected core: DB
    ) {}

    /*  record a viewer report, updating the one statistic of its user within
        the event with the time of the report (SPEC-DM UserStatistic), while
        an anonymous visitor, without any identity to recognize it by,
        records a statistic per report  */
    async report (session: Session, draft: Draft<UserStatistic>): Promise<UserStatistic> {
        const db = this.core.require()

        /*  authorize the creation on the draft  */
        await this.core.authorize(session, "create", "UserStatistic", draft)

        /*  store the draft, or update the statistic of the user with it,
            where an attribute absent from the report is unknown by now  */
        const report = {
            channelId:      draft.channelId      ?? null,
            browserType:    draft.browserType    ?? null,
            deviceType:     draft.deviceType     ?? null,
            viewportWidth:  draft.viewportWidth  ?? null,
            viewportHeight: draft.viewportHeight ?? null,
            timestamp:      new Date()
        }
        const [ row ] = await db.insert(schema.userStatistics)
            .values({ ...draft, ...report })
            .onConflictDoUpdate({
                target: [ schema.userStatistics.eventId, schema.userStatistics.userId ],
                set:    { ...report, version: this.core.bump(schema.userStatistics.version) }
            })
            .returning()
        return row
    }

    /*  list the viewer statistics of an event, the unlinked ones of a
        finished event included  */
    async list (session: Session, eventId: string): Promise<UserStatistic[]> {
        const db   = this.core.require()

        /*  load the candidate rows  */
        const rows = await db.query.userStatistics.findMany({
            where:   eq(schema.userStatistics.eventId, eventId),
            orderBy: asc(schema.userStatistics.timestamp)
        })

        /*  reduce to the rows the session may read  */
        return this.core.readable(session, "UserStatistic", rows)
    }

    /*  prune a user statistics snapshot  */
    async delete (session: Session, statistic: UserStatistic): Promise<void> {
        const db  = this.core.require()
        const id  = statistic.userStatisticId

        /*  load the stored row  */
        const row = this.core.found(await db.query.userStatistics.findFirst({ where: eq(schema.userStatistics.userStatisticId, id) }), "UserStatistic", id)

        /*  authorize the deletion on the stored row  */
        await this.core.authorize(session, "delete", "UserStatistic", row)

        /*  delete the row, version-checked (optimistic locking)  */
        const [ stored ] = await db
            .delete(schema.userStatistics)
            .where(and(eq(schema.userStatistics.userStatisticId, id), eq(schema.userStatistics.version, statistic.version)))
            .returning({ userStatisticId: schema.userStatistics.userStatisticId })
        this.core.stored(stored, "UserStatistic", id)
    }
}

