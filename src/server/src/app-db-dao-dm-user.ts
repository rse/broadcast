/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import { and, eq, isNull, ne }   from "drizzle-orm"
import * as schema               from "./app-db-ddl.js"
import type { Draft, Graph, User } from "./app-db-types.js"
import type { Session }          from "./app-db-auth.js"
import type DB                   from "./app-db-dao.js"
import type { Executor }         from "./app-db-dao.js"

/*  the Data Access Object (DAO) of the SPEC-DM entity User (SPEC-DM-user):
    a person within an event, or the administrator outside any event. It is
    one of the DAO modules of the persistence layer "app-db-dao.ts", whose
    core provides the connection, the authorization, and the shared helpers.  */
export class UserDAO {
    constructor (
        protected core: DB
    ) {}

    /*  create a new user  */
    async create (session: Session, draft: Draft<User>): Promise<User> {
        const db = this.core.require()

        /*  authorize the creation on the draft  */
        await this.core.authorize(session, "create", "User", draft)

        /*  store the draft  */
        const [ row ] = await db.insert(schema.users).values(draft).returning()
        return row
    }

    /*  list the users of an event (its access list), each with its roles  */
    async list (session: Session, eventId: string): Promise<Graph<User>[]> {
        const db   = this.core.require()

        /*  load the candidate rows  */
        const rows = await db.query.users.findMany({
            where: eq(schema.users.eventId, eventId),
            with:  { roles: true }
        })

        /*  reduce to the rows the session may read  */
        return this.core.readable(session, "User", rows)
    }

    /*  read a user with its roles  */
    async read (session: Session, userId: string): Promise<Graph<User> | undefined> {
        const db  = this.core.require()

        /*  load the row, if it exists  */
        const row = await db.query.users.findFirst({
            where: eq(schema.users.userId, userId),
            with:  { roles: true }
        })

        /*  authorize the read on the stored row  */
        if (row !== undefined)
            await this.core.authorize(session, "read", "User", row)
        return row
    }

    /*  read the user of an email address within an event, or outside any
        event (the administrator user), with its roles  */
    async readByEmail (session: Session, eventId: string | null, email: string): Promise<Graph<User> | undefined> {
        const db  = this.core.require()

        /*  load the row, if it exists  */
        const row = await db.query.users.findFirst({
            where: and(
                eventId === null ? isNull(schema.users.eventId) : eq(schema.users.eventId, eventId),
                eq(schema.users.email, email)),
            with:  { roles: true }
        })

        /*  authorize the read on the stored row  */
        if (row !== undefined)
            await this.core.authorize(session, "read", "User", row)
        return row
    }

    /*  update the changed attributes of a user  */
    async update (session: Session, user: User): Promise<User> {
        const db      = this.core.require()
        const id      = user.userId

        /*  load the stored row  */
        const row     = this.core.found(await db.query.users.findFirst({ where: eq(schema.users.userId, id) }), "User", id)

        /*  determine the changed attributes  */
        const changes = this.core.changesOf(schema.users, row, user)
        if (Object.keys(changes).length === 0)
            return row

        /*  authorize the update on the stored row for the changed attributes  */
        await this.core.authorize(session, "update", "User", row, changes)

        /*  write the changes, version-checked (optimistic locking)  */
        const [ stored ] = await db
            .update(schema.users)
            .set({ ...changes, version: this.core.bump(schema.users.version) })
            .where(and(eq(schema.users.userId, id), eq(schema.users.version, user.version)))
            .returning()
        return this.core.stored(stored, "User", id)
    }

    /*  bootstrap the administrator user outside any event from the configured
        email (SPEC-DR administrator-bootstrap): a configuration action of
        the actor System, which no session authorizes, as the administrator
        session itself originates here, run by the core within its transaction
        (see "app-db-dao.ts"), where a former administrator user of another
        email is deleted together with its revoked Administrator role  */
    async administrator (db: Executor, email: string): Promise<User> {
        /*  delete the former administrator users  */
        await db.delete(schema.users).where(and(isNull(schema.users.eventId), ne(schema.users.email, email)))

        /*  load the current administrator user, or store it  */
        const row = await db.query.users.findFirst({ where: and(isNull(schema.users.eventId), eq(schema.users.email, email)) })
        if (row !== undefined)
            return row
        const [ stored ] = await db.insert(schema.users).values({ eventId: null, email }).returning()
        return stored
    }

    /*  read the bootstrapped administrator user, the one user outside any
        event, from which the administrator session of the service originates
        (hence not authorized by any session)  */
    async readAdministrator (): Promise<User> {
        const db  = this.core.require()
        const row = await db.query.users.findFirst({ where: isNull(schema.users.eventId) })
        if (row === undefined)
            throw new Error("administrator user not bootstrapped")
        return row
    }

    /*  delete a user with its tokens and likes, unlinking its statistics,
        but refusing a user still holding a role (SPEC-UC configure-event-access)  */
    async delete (session: Session, user: User): Promise<void> {
        const db  = this.core.require()
        const id  = user.userId

        /*  load the stored row  */
        const row = this.core.found(await db.query.users.findFirst({ where: eq(schema.users.userId, id) }), "User", id)

        /*  authorize the deletion on the stored row  */
        await this.core.authorize(session, "delete", "User", row)

        /*  refuse the deletion of a user still holding a role  */
        if ((await db.query.roles.findFirst({ where: eq(schema.roles.userId, id) })) !== undefined)
            throw new Error(`User "${id}" still holds a role and cannot be removed`)

        /*  delete the row, version-checked (optimistic locking)  */
        const [ stored ] = await db
            .delete(schema.users)
            .where(and(eq(schema.users.userId, id), eq(schema.users.version, user.version)))
            .returning({ userId: schema.users.userId })
        this.core.stored(stored, "User", id)
    }
}

