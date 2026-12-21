<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex flex-col items-center gap-6 px-4 py-8">
        <!--  the configured administrator account, which needs no event  -->
        <form class="flex flex-col gap-[0.6rem] w-full max-w-192 px-8 py-6 border border-line rounded-[6px]"
            v-if="s.admin === null" v-on:submit.prevent="signIn">
            <h1 class="m-0 text-fg-5">Broadcast</h1>
            <p>{{ $t("overview.hint") }}</p>
            <h2 class="mx-0 mt-3 mb-0 text-fg-5 text-[1.2rem]">{{ $t("overview.admin") }}</h2>
            <label class="label" for="admin-username">{{ $t("overview.username") }}</label>
            <input id="admin-username" autocomplete="username" required v-model="username" />
            <label class="label" for="admin-password">{{ $t("overview.password") }}</label>
            <input id="admin-password" type="password" autocomplete="current-password" required v-model="password" />
            <button class="primary" type="submit" v-bind:disabled="username === '' || password === ''">
                {{ $t("overview.signin") }}
            </button>
        </form>

        <template v-else>
            <!--  every event in every state (SPEC-UC administer-event-list)  -->
            <section class="flex flex-col gap-[0.6rem] w-full max-w-192 px-8 py-6 border border-line rounded-[6px]">
                <h1 class="m-0 text-fg-5">X {{ $t("overview.events") }}</h1>
                <div class="text-fg-2" v-if="s.events.length === 0">{{ $t("overview.none") }}</div>
                <div class="flex items-center gap-3 px-0 py-2 border-b border-line" v-for="event of s.events" v-bind:key="event.eventId">
                    <span class="flex-1 text-fg-5">{{ event.title }}</span>
                    <span class="chip">{{ $t(`state.${event.state}`) }}</span>
                    <span class="text-fg-2 text-[0.9rem]">{{ formatDate(event.begin) }}</span>
                    <button v-on:click="open(event.eventId)">{{ $t("overview.open") }}</button>
                </div>
                <label class="flex items-center gap-2 text-fg-2 text-[0.9rem]">
                    <input type="file" accept=".yaml,.yml" v-on:change="importYAML" />
                    <span>{{ $t("overview.import") }}</span>
                </label>
            </section>

            <!--  the creation of an event (SPEC-VD mockup-administrator-create)  -->
            <form class="flex flex-col gap-[0.6rem] w-full max-w-192 px-8 py-6 border border-line rounded-[6px]"
                v-on:submit.prevent="create">
                <h1 class="m-0 text-fg-5">{{ $t("overview.create") }}</h1>
                <h2 class="mx-0 mt-3 mb-0 text-fg-5 text-[1.2rem]">{{ $t("overview.basics") }}</h2>
                <div class="flex flex-wrap gap-4">
                    <div class="flex flex-col flex-1 gap-1 min-w-40">
                        <label class="label" for="create-title">{{ $t("field.title") }}</label>
                        <input id="create-title" required v-model="draft.title" />
                    </div>
                    <div class="flex flex-col flex-1 gap-1 min-w-40">
                        <label class="label" for="create-language">{{ $t("field.language") }}</label>
                        <app-select id="create-language" v-bind:model-value="draft.language"
                            v-bind:options="languages.map((lang) => ({ value: lang, label: lang }))"
                            v-on:update:model-value="draft.language = $event as API.Language" />
                    </div>
                </div>
                <div class="flex flex-wrap gap-4">
                    <div class="flex flex-col flex-1 gap-1 min-w-40">
                        <label class="label" for="create-date">{{ $t("overview.date") }}</label>
                        <app-date id="create-date" mode="date" v-model="draft.date" />
                    </div>
                    <div class="flex flex-col flex-1 gap-1 min-w-40">
                        <label class="label" for="create-from">{{ $t("overview.from") }}</label>
                        <app-time id="create-from" v-model="draft.from" />
                    </div>
                    <div class="flex flex-col flex-1 gap-1 min-w-40">
                        <label class="label" for="create-to">{{ $t("overview.to") }}</label>
                        <app-time id="create-to" v-model="draft.to" />
                    </div>
                </div>
                <label class="label" for="create-description">{{ $t("field.description") }}</label>
                <textarea id="create-description" rows="3" v-model="draft.description"></textarea>
                <h2 class="mx-0 mt-3 mb-0 text-fg-5 text-[1.2rem]">{{ $t("overview.type") }}</h2>
                <div class="flex flex-wrap gap-2">
                    <button type="button" v-for="profile of profiles" v-bind:key="profile.id"
                        class="flex flex-col items-start min-w-32 rounded-[6px]"
                        v-bind:class="{ 'border-acc-dark bg-acc-dark text-white': draft.profile === profile.id }"
                        v-on:click="draft.profile = profile.id">
                        <span>{{ $t(`profile.${profile.id}`) }}</span>
                        <span class="text-[0.75rem]" v-bind:class="draft.profile === profile.id ? 'text-white' : 'text-fg-2'">{{ profile.audience }} – {{ $t(`moderation.${profile.moderation}`) }}</span>
                    </button>
                </div>
                <div class="p-3 rounded-[6px] bg-acc-bg text-acc-fg">{{ $t("overview.summary", { profile: $t(`profile.${draft.profile}`), audience: selectedProfile.audience }) }}</div>
                <div class="text-reject-fg" v-if="invalid">{{ $t("overview.period") }}</div>
                <button class="primary" type="submit" v-bind:disabled="invalid || draft.title === ''">
                    {{ $t("overview.submit") }}
                </button>
            </form>
        </template>
    </div>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { DateTime }         from "luxon"
import { API }              from "broadcast-common"
import { state, adminLogin, createEvent, importEvent } from "./app-store.js"
import AppSelect            from "./app-select.vue"
import AppDate              from "./app-date.vue"
import AppTime              from "./app-time.vue"

/*  the event type profiles of the creation (SPEC-VD
    mockup-administrator-create), presetting the interaction channels and
    their moderation for the expected audience size  */
type Moderation = "moderated" | "unmoderated" | "mixed"
const profiles: { id: string, audience: number, moderation: Moderation }[] = [
    { id: "conference", audience: 200,   moderation: "moderated"   },
    { id: "townhall",   audience: 10000, moderation: "moderated"   },
    { id: "event",      audience: 10000, moderation: "moderated"   },
    { id: "meeting",    audience: 150,   moderation: "mixed"       },
    { id: "lecture",    audience: 75,    moderation: "unmoderated" }
]

/*  the overview of the administrator: the login of the configured
    administrator account, the list of every event (SPEC-UC
    administer-event-list), and the creation and import of events  */
export default defineComponent({
    name: "AppOverview",
    components: { AppSelect, AppDate, AppTime },
    data () {
        return {
            s:         state,
            languages: API.languages,
            profiles,
            username:  "",
            password:  "",
            draft: {
                title:       "",
                language:    "de" as API.Language,
                date:        DateTime.now().toISODate(),
                from:        "10:00",
                to:          "11:00",
                description: "",
                profile:     "townhall"
            }
        }
    },
    computed: {
        /*  the selected event type profile  */
        selectedProfile (): { id: string, audience: number, moderation: Moderation } {
            return profiles.find((p) => p.id === this.draft.profile) ?? profiles[0]
        },

        /*  the planned period of the draft  */
        begin (): DateTime {
            return DateTime.fromISO(`${this.draft.date}T${this.draft.from}`)
        },
        end (): DateTime {
            return DateTime.fromISO(`${this.draft.date}T${this.draft.to}`)
        },

        /*  whether the planned period is invalid, validated before going live
            (SPEC-IC validate-before-live)  */
        invalid (): boolean {
            return !this.begin.isValid || !this.end.isValid || this.end <= this.begin
        }
    },
    methods: {
        /*  log in as the administrator  */
        async signIn (): Promise<void> {
            if (await adminLogin(this.username, this.password))
                this.password = ""
        },

        /*  format the begin of an event  */
        formatDate (iso: string): string {
            return DateTime.fromISO(iso).setLocale(this.s.language).toLocaleString(DateTime.DATETIME_MED)
        },

        /*  open an event by its access URL  */
        open (eventId: string): void {
            globalThis.location.hash = `#/event=${encodeURIComponent(eventId)}`
        },

        /*  create the drafted event with the presets of its profile  */
        async create (): Promise<void> {
            const moderation = this.selectedProfile.moderation
            const event = await createEvent({
                title:              this.draft.title,
                language:           this.draft.language,
                description:        this.draft.description,
                begin:              this.begin.toUTC().toISO()!,
                end:                this.end.toUTC().toISO()!,
                chatEnabled:        true,
                questionsEnabled:   true,
                chatModerator:      moderation === "moderated",
                questionsModerator: moderation !== "unmoderated"
            })
            if (event !== undefined)
                this.open(event.eventId)
        },

        /*  import a portable event from a YAML file  */
        async importYAML (event: Event): Promise<void> {
            const input = event.target as HTMLInputElement
            const file  = input.files?.[0]
            if (file !== undefined)
                await importEvent(await file.text())
            input.value = ""
        }
    }
})
</script>

