/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import { and, eq, ne }           from "drizzle-orm"
import * as schema               from "./app-db-ddl.js"
import type { Draft, Graph, Channel } from "./app-db-types.js"
import type { Session }          from "./app-db-auth.js"
import type DB                   from "./app-db-dao.js"

/*  the Data Access Object (DAO) of the SPEC-DM entity Channel
    (SPEC-DM-channel): a logical content stream of an event, of which one is
    the default every viewer enters the event with. It is one of the DAO
    modules of the persistence layer "app-db-dao.ts", whose core provides the
    connection, the authorization, and the shared helpers.  */
export class ChannelDAO {
    constructor (
        protected core: DB
    ) {}

    /*  create a new channel, unmarking the default of the other channels of
        the event if it is the default (SPEC-DR single-default), or marking it
        if the event has no default channel yet (SPEC-DR initial-default)  */
    async create (session: Session, draft: Draft<Channel>): Promise<Channel> {
        const db = this.core.require()

        /*  authorize the creation on the draft  */
        await this.core.authorize(session, "create", "Channel", draft)

        /*  bundle multiple operations into a single transaction  */
        return db.transaction(async (tx) => {
            /*  unmark the default sibling rows first, as only one may be the default  */
            if (draft.default === true)
                await tx.update(schema.channels)
                    .set({ default: false, version: this.core.bump(schema.channels.version) })
                    .where(and(eq(schema.channels.eventId, draft.eventId), eq(schema.channels.default, true)))

            /*  derive the default, as one has to be the default once one exists  */
            const isDefault = draft.default === true || (await tx.query.channels.findFirst({
                where: and(eq(schema.channels.eventId, draft.eventId), eq(schema.channels.default, true))
            })) === undefined

            /*  store the draft  */
            const [ row ] = await tx.insert(schema.channels).values({ ...draft, default: isDefault }).returning()
            return row
        })
    }

    /*  list the channels of an event, each with its resources and their
        provider parameters, as far as the session may read them  */
    async list (session: Session, eventId: string): Promise<Graph<Channel>[]> {
        const db   = this.core.require()

        /*  load the candidate rows  */
        const rows = await db.query.channels.findMany({
            where: eq(schema.channels.eventId, eventId),
            with:  { resources: { with: { params: true } } }
        })

        /*  reduce the channels, then their resources and parameters, to the readable ones  */
        const channels = await this.core.readable(session, "Channel", rows)
        for (const channel of channels) {
            channel.resources = await this.core.readable(session, "Resource", channel.resources)
            for (const resource of channel.resources)
                resource.params = await this.core.readable(session, "ResourceProviderParam", resource.params)
        }
        return channels
    }

    /*  read a channel  */
    async read (session: Session, channelId: string): Promise<Channel | undefined> {
        const db  = this.core.require()

        /*  load the row, if it exists  */
        const row = await db.query.channels.findFirst({ where: eq(schema.channels.channelId, channelId) })

        /*  authorize the read on the stored row  */
        if (row !== undefined)
            await this.core.authorize(session, "read", "Channel", row)
        return row
    }

    /*  update the changed attributes of a channel, unmarking the other
        channels of the event if it becomes the default, but rejecting its
        direct unmarking (SPEC-DR single-default)  */
    async update (session: Session, channel: Channel): Promise<Channel> {
        const db      = this.core.require()
        const id      = channel.channelId

        /*  load the stored row  */
        const row     = this.core.found(await db.query.channels.findFirst({ where: eq(schema.channels.channelId, id) }), "Channel", id)

        /*  determine the changed attributes  */
        const changes = this.core.changesOf(schema.channels, row, channel)
        if (Object.keys(changes).length === 0)
            return row

        /*  reject the direct unmarking, as one has to stay the default  */
        if (changes.default === false)
            throw new Error(`Channel "${id}" is the default and can be unmarked only by marking another channel`)

        /*  authorize the update on the stored row for the changed attributes  */
        await this.core.authorize(session, "update", "Channel", row, changes)

        /*  bundle multiple operations into a single transaction  */
        return db.transaction(async (tx) => {
            /*  unmark the default sibling rows first, as only one may be the default  */
            if (changes.default === true)
                await tx.update(schema.channels)
                    .set({ default: false, version: this.core.bump(schema.channels.version) })
                    .where(and(
                        eq(schema.channels.eventId, row.eventId),
                        ne(schema.channels.channelId, id),
                        eq(schema.channels.default, true)))

            /*  write the changes, version-checked (optimistic locking)  */
            const [ stored ] = await tx
                .update(schema.channels)
                .set({ ...changes, version: this.core.bump(schema.channels.version) })
                .where(and(eq(schema.channels.channelId, id), eq(schema.channels.version, channel.version)))
                .returning()
            return this.core.stored(stored, "Channel", id)
        })
    }

    /*  delete a channel with its resources, rejecting the deletion of the
        default one while other channels of the event exist (SPEC-DR
        single-default), where the viewers of a deleted channel fall back to
        the default one on their own (SPEC-DR initial-channel)  */
    async delete (session: Session, channel: Channel): Promise<void> {
        const db  = this.core.require()
        const id  = channel.channelId

        /*  load the stored row  */
        const row = this.core.found(await db.query.channels.findFirst({ where: eq(schema.channels.channelId, id) }), "Channel", id)

        /*  authorize the deletion on the stored row  */
        await this.core.authorize(session, "delete", "Channel", row)

        /*  reject the deletion of the default row, as one has to stay the default  */
        if (row.default && (await db.query.channels.findFirst({
            where: and(eq(schema.channels.eventId, row.eventId), ne(schema.channels.channelId, id))
        })) !== undefined)
            throw new Error(`Channel "${id}" is the default and can be deleted only after marking another channel`)

        /*  delete the row, version-checked (optimistic locking)  */
        const [ stored ] = await db
            .delete(schema.channels)
            .where(and(eq(schema.channels.channelId, id), eq(schema.channels.version, channel.version)))
            .returning({ channelId: schema.channels.channelId })
        this.core.stored(stored, "Channel", id)
    }
}

