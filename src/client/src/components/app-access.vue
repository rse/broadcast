<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex flex-col gap-8">
        <!--  the exchange with the Event Registration System (SPEC-UC create-event-import)  -->
        <section class="flex flex-col gap-[0.6rem]">
            <h3 class="m-0 text-fg-5">{{ $t("access.import") }}</h3>
            <p class="m-0 text-fg-2">{{ $t("access.importHint") }}</p>
            <input type="file" accept=".xlsx" v-bind:disabled="busy" v-on:change="importSheet" />
            <template v-if="result !== null">
                <div class="p-3 rounded-[6px] bg-acc-bg text-acc-fg">
                    {{ $t("access.summary", { created: result.created, existing: result.existing }) }}
                </div>
                <div class="flex flex-col gap-1 text-[0.85rem]">
                    <div class="flex gap-3" v-for="entry of result.access.slice(0, 5)" v-bind:key="entry.email">
                        <span class="min-w-56">{{ entry.email }}</span>
                        <code class="wrap-anywhere">{{ base }}{{ entry.url }}</code>
                    </div>
                </div>
                <button class="primary self-start" v-on:click="downloadSheet">
                    <i class="fas fa-file-excel"></i> {{ $t("access.download") }}
                </button>
            </template>
        </section>

        <!--  the access list with the roles of its users (SPEC-UC configure-event-access, configure-event-roles)  -->
        <section class="flex flex-col gap-[0.6rem]">
            <h3 class="m-0 text-fg-5">{{ $t("access.users") }} <span class="text-fg-2">{{ s.users.length }}</span></h3>
            <input class="max-w-96" v-model="search" v-bind:placeholder="$t('access.search')" />
            <table class="w-full border-collapse">
                <thead>
                    <tr>
                        <th class="px-2 py-[0.35rem] border-b border-line text-left text-fg-2 text-[0.85rem]">{{ $t("access.email") }}</th>
                        <th class="px-2 py-[0.35rem] border-b border-line text-left text-fg-2 text-[0.85rem]">{{ $t("access.firstname") }}</th>
                        <th class="px-2 py-[0.35rem] border-b border-line text-left text-fg-2 text-[0.85rem]">{{ $t("access.lastname") }}</th>
                        <th class="px-2 py-[0.35rem] border-b border-line text-left text-fg-2 text-[0.85rem]">{{ $t("access.roles") }}</th>
                        <th class="px-2 py-[0.35rem] border-b border-line text-left text-fg-2 text-[0.85rem]"></th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="user of shown" v-bind:key="user.userId">
                        <td class="px-2 py-[0.35rem] border-b border-line text-left">{{ user.email }}</td>
                        <td class="px-2 py-[0.35rem] border-b border-line text-left">{{ user.firstname }}</td>
                        <td class="px-2 py-[0.35rem] border-b border-line text-left">{{ user.lastname }}</td>
                        <td class="flex flex-wrap gap-1 px-2 py-[0.35rem] border-b border-line text-left">
                            <button class="pill" v-for="type of roleTypes" v-bind:key="type"
                                v-bind:class="{ active: roleOf(user, type) !== undefined }"
                                v-on:click="toggleRole(user, type)">
                                {{ $t(`role.${type}`) }}
                            </button>
                        </td>
                        <td class="px-2 py-[0.35rem] border-b border-line text-left">
                            <button class="danger" v-on:click="removeUser(user)">
                                {{ confirming === user.userId ? $t("common.confirm") : $t("common.delete") }}
                            </button>
                        </td>
                    </tr>
                </tbody>
            </table>
            <div class="text-fg-2 text-[0.85rem]" v-if="matching.length > shown.length">
                {{ $t("access.more", { count: matching.length - shown.length }) }}
            </div>
            <form class="flex gap-2" v-on:submit.prevent="addUser">
                <input class="flex-1" type="email" required v-model="draft.email" v-bind:placeholder="$t('access.email')" />
                <input class="flex-1" v-model="draft.firstname" v-bind:placeholder="$t('access.firstname')" />
                <input class="flex-1" v-model="draft.lastname" v-bind:placeholder="$t('access.lastname')" />
                <button type="submit" v-bind:disabled="draft.email.trim() === ''">{{ $t("common.add") }}</button>
            </form>
        </section>
    </div>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import type { API }         from "broadcast-common"
import { state, config, notify, importAttendees } from "../app-store.js"
import * as Excel           from "../app-excel.js"

/*  the roles the manager grants (SPEC-AM manager-roles)  */
const roleTypes: API.RoleType[] = [ "Attendee", "Moderator", "Presenter", "Manager" ]

/*  the most users the list renders at once  */
const pageSize = 200

/*  the access list of the event: the import of the sheet of the Event
    Registration System with the return of the personal access URLs, and
    the users with their roles  */
export default defineComponent({
    name: "AppAccess",
    data () {
        return {
            s:          state,
            roleTypes,
            busy:       false,
            sheet:      null as Excel.AttendeeSheet | null,
            result:     null as { access: API.Access[], created: number, existing: number } | null,
            search:     "",
            draft:      { email: "", firstname: "", lastname: "" },
            confirming: null as string | null
        }
    },
    computed: {
        /*  the base of the access URLs  */
        base (): string {
            return `${globalThis.location.origin}${globalThis.location.pathname}`
        },

        /*  the users matching the search  */
        matching (): API.User[] {
            const search = this.search.trim().toLowerCase()
            return this.s.users.filter((user) => search === ""
                || `${user.email} ${user.firstname} ${user.lastname}`.toLowerCase().includes(search))
        },

        /*  the users the list renders  */
        shown (): API.User[] {
            return this.matching.slice(0, pageSize)
        }
    },
    methods: {
        /*  the role of a type a user holds  */
        roleOf (user: API.User, type: API.RoleType): API.Role | undefined {
            return user.roles.find((role) => role.type === type)
        },

        /*  grant or revoke a role  */
        toggleRole (user: API.User, type: API.RoleType): void {
            const role = this.roleOf(user, type)
            const action = role === undefined ? config.grantRole({ userId: user.userId, type }) : config.revokeRole(role)
            action.catch(() => {})
        },

        /*  perform an irreversible action after a second click  */
        confirm (id: string): boolean {
            if (this.confirming === id) {
                this.confirming = null
                return true
            }
            this.confirming = id
            setTimeout(() => {
                if (this.confirming === id)
                    this.confirming = null
            }, 4000)
            return false
        },

        /*  add a user to the access list  */
        async addUser (): Promise<void> {
            const draft = {
                eventId:   this.s.route.eventId!,
                email:     this.draft.email.trim(),
                firstname: this.draft.firstname.trim(),
                lastname:  this.draft.lastname.trim()
            }
            if (await config.createUser(draft))
                this.draft = { email: "", firstname: "", lastname: "" }
        },

        /*  remove a user from the access list  */
        removeUser (user: API.User): void {
            if (this.confirm(user.userId))
                config.deleteUser(user).catch(() => {})
        },

        /*  import the attendees of an uploaded sheet and issue their tokens  */
        async importSheet (event: Event): Promise<void> {
            const input = event.target as HTMLInputElement
            const file  = input.files?.[0]
            input.value = ""
            if (file === undefined)
                return
            this.busy   = true
            this.result = null
            try {
                this.sheet = await Excel.readAttendees(file)
                const access = await importAttendees(this.sheet.attendees)
                if (access !== undefined) {
                    const created = access.filter((entry) => entry.created).length
                    this.result = { access, created, existing: access.length - created }
                }
            }
            catch (err: unknown) {
                notify(err instanceof Error ? err.message : String(err), true)
            }
            finally {
                this.busy = false
            }
        },

        /*  download the returned sheet with its access URLs (SPEC-FR registration-export)  */
        async downloadSheet (): Promise<void> {
            if (this.sheet === null || this.result === null)
                return
            const blob = await Excel.writeAccess(this.sheet, this.result.access, this.base)
            Excel.download(blob, "registration.xlsx")
        }
    }
})
</script>

