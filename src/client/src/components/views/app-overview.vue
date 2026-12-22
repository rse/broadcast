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
        <form class="flex flex-col gap-5 w-full max-w-[750px] p-4"
            v-if="s.admin === null" v-on:submit.prevent="signIn">
            <h1 class="m-[0px] text-h2 text-text-primary">Broadcast</h1>
            <p class="m-[0px] text-body-0 text-text-secondary">{{ $t("overview.hint") }}</p>
            <h2 class="m-[0px] text-h3 text-text-primary">{{ $t("overview.admin") }}</h2>
            <div class="flex flex-col gap-1">
                <label class="text-body-minus-1 text-text-secondary" for="admin-username">{{ $t("overview.username") }}</label>
                <input id="admin-username" class="px-4 py-2 border-border-light rounded-large bg-transparent text-text-primary text-body-0 hover:bg-controls-hover"
                    autocomplete="username" required v-model="username" />
            </div>
            <div class="flex flex-col gap-1">
                <label class="text-body-minus-1 text-text-secondary" for="admin-password">{{ $t("overview.password") }}</label>
                <input id="admin-password" class="px-4 py-2 border-border-light rounded-large bg-transparent text-text-primary text-body-0 hover:bg-controls-hover"
                    type="password" autocomplete="current-password" required v-model="password" />
            </div>
            <button class="primary self-start px-4 py-2 text-control-0" type="submit" v-bind:disabled="username === '' || password === ''">
                {{ $t("overview.signin") }}
            </button>
        </form>

        <template v-else>
            <!--  every event in every state (SPEC-UC administer-event-list)  -->
            <section class="flex flex-col gap-4 w-full max-w-[750px] p-4">
                <h1 class="m-[0px] text-h2 text-text-primary">X {{ $t("overview.events") }}</h1>
                <div class="text-body-0 text-text-secondary" v-if="s.events.length === 0">{{ $t("overview.none") }}</div>
                <div class="flex items-center gap-3 py-2 border-b border-border-light" v-for="event of s.events" v-bind:key="event.eventId">
                    <span class="flex-1 text-body-0 text-text-primary">{{ event.title }}</span>
                    <span class="chip">{{ $t(`state.${event.state}`) }}</span>
                    <span class="text-body-minus-1 text-text-secondary">{{ formatDate(event.begin) }}</span>
                    <button type="button" class="px-4 py-2 border-border-light rounded-large bg-transparent text-text-secondary text-control-0 hover:enabled:border-border-light hover:enabled:bg-controls-hover hover:enabled:text-controls-active"
                        v-on:click="open(event.eventId)">
                        {{ $t("overview.open") }}
                    </button>
                </div>
                <label class="flex items-center gap-2 text-body-minus-1 text-text-secondary">
                    <input type="file" accept=".yaml,.yml" v-on:change="importYAML" />
                    <span>{{ $t("overview.import") }}</span>
                </label>
            </section>

            <!--  the creation of an event (SPEC-VD mockup-administrator-create)  -->
            <form class="flex flex-col gap-6 w-full max-w-[750px] p-4"
                v-on:submit.prevent="create">
                <h1 class="m-[0px] text-h2 text-text-primary">{{ $t("overview.create") }}</h1>
                <h2 class="m-[0px] text-h3 text-text-primary">{{ $t("overview.basics") }}</h2>

                <!--  the basics: title and language, date and period, description  -->
                <div class="grid grid-cols-1 gap-x-[11px] gap-y-5 sm:grid-cols-3">
                    <div class="flex flex-col gap-1 sm:col-start-1">
                        <label class="text-body-minus-1 text-text-secondary" for="create-title">{{ $t("field.title") }}</label>
                        <app-editable id="create-title" v-model="draft.title" />
                    </div>
                    <div class="flex flex-col gap-1">
                        <label class="text-body-minus-1 text-text-secondary" for="create-language">{{ $t("field.language") }}</label>
                        <app-select id="create-language" v-bind:model-value="draft.language"
                            v-bind:options="languages.map((lang) => ({ value: lang, label: lang }))"
                            v-on:update:model-value="draft.language = $event as API.Language" />
                    </div>
                    <div class="flex flex-col gap-1 sm:col-start-1">
                        <label class="text-body-minus-1 text-text-secondary" for="create-date">{{ $t("overview.date") }}</label>
                        <app-date id="create-date" mode="date" v-model="draft.date" />
                        <div class="flex items-center gap-[10px] text-body-minus-1 text-reject-fg" v-if="invalid">
                            <i class="fas fa-circle-info text-(length:--spacing-icon-small)"></i>
                            {{ $t("overview.period") }}
                        </div>
                    </div>
                    <div class="flex flex-col gap-1">
                        <label class="text-body-minus-1 text-text-secondary" for="create-from">{{ $t("overview.from") }}</label>
                        <app-time id="create-from" v-model="draft.from" />
                    </div>
                    <div class="flex flex-col gap-1">
                        <label class="text-body-minus-1 text-text-secondary" for="create-to">{{ $t("overview.to") }}</label>
                        <app-time id="create-to" v-model="draft.to" />
                    </div>
                    <div class="flex flex-col gap-1 sm:col-span-3">
                        <label class="text-body-minus-1 text-text-secondary" for="create-description">{{ $t("field.description") }}</label>
                        <app-editable id="create-description" multiline v-model="draft.description" />
                    </div>
                </div>

                <!--  the event type profiles  -->
                <h2 class="m-[0px] text-h3 text-text-primary">{{ $t("overview.type") }}</h2>
                <div class="flex flex-wrap gap-2">
                    <button type="button" v-for="profile of profiles" v-bind:key="profile.id"
                        class="flex-1 flex flex-col items-start gap-3 min-w-32 p-2 rounded-small text-left text-body-0"
                        v-bind:class="draft.profile === profile.id ?
                            'border-primitiv-blue-4 bg-primitiv-blue-4 text-text-inverted font-bold hover:enabled:border-primitiv-blue-4 hover:enabled:bg-primitiv-blue-4' :
                            'border-border-light bg-transparent text-text-primary font-normal hover:enabled:border-border-light hover:enabled:bg-controls-hover'"
                        v-bind:aria-pressed="draft.profile === profile.id"
                        v-on:click="draft.profile = profile.id">
                        <span class="whitespace-nowrap">{{ $t(`profile.${profile.id}`) }}</span>

                        <!--  the line trimmed to its cap height, as in the design  -->
                        <span class="text-body-minus-2 font-normal [text-box-trim:trim-both] [text-box-edge:cap_alphabetic]"
                            v-bind:class="draft.profile === profile.id ? 'text-text-inverted' : 'text-text-secondary'">
                            {{ profile.audience }} - {{ $t(`moderation.${profile.moderation}`) }}
                        </span>
                    </button>
                </div>
                <div class="p-2 rounded-small bg-primitiv-blue-0 text-primitiv-blue-4 text-body-0">
                    {{ $t("overview.summary", { profile: $t(`profile.${draft.profile}`), audience: selectedProfile.audience }) }}
                </div>
                <button class="primary self-start px-4 py-2 text-control-0" type="submit" v-bind:disabled="invalid || draft.title === ''">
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
import { state, adminLogin, createEvent, importEvent } from "../../app-store.js"
import AppEditable          from "../widgets/app-editable.vue"
import AppSelect            from "../widgets/app-select.vue"
import AppDate              from "../widgets/app-date.vue"
import AppTime              from "../widgets/app-time.vue"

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
    components: { AppEditable, AppSelect, AppDate, AppTime },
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

