<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex flex-col gap-3 max-w-288 mx-auto my-0 p-4" v-if="event !== null">
        <!--  the lifecycle of the event (SPEC-UC publish-start-finish)  -->
        <div class="flex items-center gap-3">
            <button type="button" class="flex items-center justify-center w-10 px-0 py-2 border-border-light rounded-large bg-transparent text-icon-default hover:enabled:border-border-light hover:enabled:bg-controls-hover hover:enabled:text-controls-active"
                v-if="s.admin !== null" v-bind:aria-label="$t('header.back')" v-tippy="$t('header.back')" v-on:click="back">
                <i class="fas fa-chevron-left text-(length:--spacing-icon-medium)"></i>
            </button>
            <h1 class="m-0 text-fg-5 text-[1.4rem]">{{ event.title }}</h1>
            <span class="chip">{{ $t(`state.${event.state}`) }}</span>
            <span class="flex-1"></span>
            <button v-if="event.state === 'planning'" v-on:click="lifecycle('publish')">
                {{ $t("manager.publish") }}
            </button>
            <button class="primary" v-if="event.state === 'planning' || event.state === 'published'"
                v-on:click="lifecycle('start')">
                {{ $t("manager.start") }}
            </button>
            <button class="danger" v-if="event.state === 'running'" v-on:click="confirmed('finish')">
                {{ confirming === "finish" ? $t("manager.confirmFinish") : $t("manager.finish") }}
            </button>
        </div>
        <div class="flex items-center gap-2">
            <span class="label">{{ $t("manager.url") }}</span>
            <code class="px-2 py-[0.2rem] rounded-[4px] bg-bg-2 text-[0.85rem] wrap-anywhere">{{ url }}</code>
            <button class="icon" v-tippy="$t('manager.copy')" v-on:click="copy"><i class="fas fa-copy"></i></button>
        </div>

        <TabsRoot v-model="tab">
            <TabsList class="tab-list">
                <TabsTrigger class="tab-trigger" v-for="t of tabs" v-bind:key="t" v-bind:value="t">
                    {{ $t(`manager.tab.${t}`) }}
                </TabsTrigger>
            </TabsList>

            <!--  the settings of the event (SPEC-UC configure-event)  -->
            <TabsContent class="pt-4" value="settings">
                <form v-on:submit.prevent="save">
                    <fieldset class="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-x-5 gap-y-3 mx-0 mt-0 mb-4 px-4 pt-3 pb-4 border border-line rounded-[6px]"
                        v-for="(fields, id) of groups" v-bind:key="id">
                        <legend class="px-2 py-0 text-fg-5 font-bold">{{ $t(`manager.group.${id}`) }}</legend>
                        <div class="flex" v-for="f of fields" v-bind:key="f.key"
                            v-bind:class="[ f.kind === 'bool' ? 'flex-row-reverse justify-end items-center gap-2' : 'flex-col gap-1', { 'col-span-full': f.kind === 'textarea' } ]">
                            <label class="label" v-bind:for="`field-${f.key}`">{{ $t(`field.${f.key}`) }}</label>
                            <app-checkbox v-if="f.kind === 'bool'" v-bind:id="`field-${f.key}`"
                                v-bind:model-value="draft[f.key] === true" v-on:update:model-value="draft[f.key] = $event" />
                            <app-number v-else-if="f.kind === 'number'" v-bind:id="`field-${f.key}`" v-bind:min="1"
                                v-bind:model-value="Number(draft[f.key])" v-on:update:model-value="draft[f.key] = $event" />
                            <app-date v-else-if="f.kind === 'datetime'" v-bind:id="`field-${f.key}`" mode="datetime"
                                v-bind:model-value="String(draft[f.key] ?? '')" v-on:update:model-value="draft[f.key] = $event" />
                            <app-select v-else-if="f.kind === 'select'" v-bind:id="`field-${f.key}`"
                                v-bind:options="(f.options ?? []).map((option) => ({ value: option, label: f.key === 'language' ? option : $t(`nameDisplay.${option}`) }))"
                                v-bind:model-value="String(draft[f.key] ?? '')" v-on:update:model-value="draft[f.key] = $event" />
                            <textarea v-else-if="f.kind === 'textarea'" v-bind:id="`field-${f.key}`" rows="3"
                                v-bind:value="String(draft[f.key] ?? '')" v-on:input="setText(f.key, $event)"></textarea>
                            <input v-else v-bind:id="`field-${f.key}`"
                                v-bind:value="draft[f.key]" v-on:input="setText(f.key, $event)" />
                            <span class="text-reject-fg text-[0.8rem]" v-if="errors[f.key] !== undefined">{{ $t(errors[f.key]!) }}</span>
                        </div>
                    </fieldset>
                    <div class="flex justify-end gap-2">
                        <button type="button" v-bind:disabled="!dirty" v-on:click="reset">{{ $t("common.reset") }}</button>
                        <button class="primary" type="submit" v-bind:disabled="!dirty || Object.keys(errors).length > 0">
                            {{ $t("common.save") }}
                        </button>
                    </div>
                </form>

                <!--  the portability, the export, and the deletion of the event  -->
                <fieldset class="block mx-0 mt-0 mb-4 px-4 pt-3 pb-4 border border-line rounded-[6px]">
                    <legend class="px-2 py-0 text-fg-5 font-bold">{{ $t("manager.group.data") }}</legend>
                    <div class="flex justify-end gap-2">
                        <button v-on:click="downloadEvent"><i class="fas fa-file-export"></i> {{ $t("manager.exportEvent") }}</button>
                        <button v-bind:disabled="event.state !== 'finished'" v-on:click="downloadMessages">
                            <i class="fas fa-file-excel"></i> {{ $t("manager.exportMessages") }}
                        </button>
                        <span class="flex-1"></span>
                        <button class="danger" v-on:click="confirmed('delete')">
                            <i class="fas fa-trash"></i>
                            {{ confirming === "delete" ? $t("manager.confirmDelete") : $t("manager.delete") }}
                        </button>
                    </div>
                </fieldset>
            </TabsContent>

            <TabsContent class="pt-4" value="channels">
                <app-channels></app-channels>
            </TabsContent>
            <TabsContent class="pt-4" value="agenda">
                <app-agenda></app-agenda>
            </TabsContent>
            <TabsContent class="pt-4" value="access">
                <app-access></app-access>
            </TabsContent>
            <TabsContent class="pt-4" value="statistics">
                <app-statistics></app-statistics>
            </TabsContent>
        </TabsRoot>
    </div>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { TabsRoot, TabsList, TabsTrigger, TabsContent } from "reka-ui"
import { API }              from "broadcast-common"
import {
    state, full, notify, updateEvent, transitionEvent, deleteEvent,
    exportEvent, exportMessages
} from "../../app-store.js"
import * as Excel           from "../../app-excel.js"
import AppCheckbox          from "../widgets/app-checkbox.vue"
import AppNumber            from "../widgets/app-number.vue"
import AppDate              from "../widgets/app-date.vue"
import AppSelect            from "../widgets/app-select.vue"
import AppChannels          from "../app-channels.vue"
import AppAgenda            from "../app-agenda.vue"
import AppAccess            from "../app-access.vue"
import AppStatistics        from "../app-statistics.vue"

/*  the settings of the event the form edits, grouped by their concern,
    where the presenter alert and the active agenda point are steered live  */
type Key  = Exclude<(typeof API.eventAttributes)[number], "presenterAlert" | "presenterAlertState" | "activeAgendaPointId">
type Kind = "text" | "textarea" | "bool" | "number" | "datetime" | "select"
type Field = { key: Key, kind: Kind, options?: readonly string[] }
const nameDisplays = [ "full", "firstname", "anonymous" ] as const
const groups: Record<string, Field[]> = {
    basics: [
        { key: "title",                        kind: "text" },
        { key: "language",                     kind: "select", options: API.languages },
        { key: "begin",                        kind: "datetime" },
        { key: "end",                          kind: "datetime" },
        { key: "description",                  kind: "textarea" }
    ],
    access: [
        { key: "allowAccessAnonymous",         kind: "bool" },
        { key: "expireAuthTokenOnFirstUse",    kind: "bool" },
        { key: "authTokenValidity",            kind: "number" },
        { key: "loginInfoToBeAccepted",        kind: "bool" },
        { key: "accessEmailPattern",           kind: "text" },
        { key: "loginInfo",                    kind: "textarea" },
        { key: "interactionInfoToBeAccepted",  kind: "bool" },
        { key: "interactionInfo",              kind: "textarea" }
    ],
    chat: [
        { key: "chatEnabled",                  kind: "bool" },
        { key: "chatModerator",                kind: "bool" },
        { key: "chatAllowAnonymous",           kind: "bool" },
        { key: "chatReply",                    kind: "bool" },
        { key: "supportEnabled",               kind: "bool" },
        { key: "chatName",                     kind: "select", options: nameDisplays },
        { key: "chatThrottling",               kind: "number" }
    ],
    questions: [
        { key: "questionsEnabled",             kind: "bool" },
        { key: "questionsModerator",           kind: "bool" },
        { key: "questionsAllowAnonymous",      kind: "bool" },
        { key: "questionsPrivate",             kind: "bool" },
        { key: "questionsName",                kind: "select", options: nameDisplays },
        { key: "questionsThrottling",          kind: "number" }
    ],
    sentiment: [
        { key: "sentimentSenderAnalysis",      kind: "bool" },
        { key: "sentimentSenderAutoPrevent",   kind: "bool" },
        { key: "sentimentModeratorAnalysis",   kind: "bool" },
        { key: "sentimentModeratorAutoAccept", kind: "bool" },
        { key: "sentimentModeratorAutoReject", kind: "bool" }
    ],
    app: [
        { key: "appEnabled",                   kind: "bool" },
        { key: "appTitle",                     kind: "text" },
        { key: "appURL",                       kind: "text" },
        { key: "appAdminURL",                  kind: "text" }
    ]
}
const keys = Object.values(groups).flat().map((field) => field.key)

/*  whether an email pattern is a valid regular expression  */
const validPattern = (pattern: string): boolean => {
    try {
        return new RegExp(pattern).source !== ""
    }
    catch {
        return false
    }
}

/*  the tabs of the configuration  */
const tabs = [ "settings", "channels", "agenda", "access", "statistics" ] as const

/*  the configuration of the event by its manager (SPEC-DP master-detail):
    its lifecycle, its settings validated before they go live (SPEC-IC
    validate-before-live), its channels, agenda, tags, access list, and
    statistics, and its export  */
export default defineComponent({
    name: "AppManager",
    components: {
        TabsRoot, TabsList, TabsTrigger, TabsContent,
        AppCheckbox, AppNumber, AppDate, AppSelect,
        AppChannels, AppAgenda, AppAccess, AppStatistics
    },
    data () {
        return {
            s:          state,
            groups,
            tabs,
            tab:        "settings",
            draft:      {} as Partial<Record<Key, string | number | boolean>>,
            confirming: null as "finish" | "delete" | null,
            base:       null as API.Event | null
        }
    },
    computed: {
        /*  the full event the manager reads  */
        event (): API.Event | null {
            return full(this.s.event) ? this.s.event : null
        },

        /*  the access URL of the event  */
        url (): string {
            return `${globalThis.location.origin}${globalThis.location.pathname}${API.accessURL(this.event!.eventId)}`
        },

        /*  the identity and version of the event, which a changed event bumps  */
        revision (): string {
            return `${this.event?.eventId ?? ""}:${this.event?.version ?? ""}`
        },

        /*  the settings changed relative to the event the form was filled
            from, as the form may be filled before the full event is loaded  */
        changes (): Partial<API.Event> {
            const changes: Record<string, unknown> = {}
            for (const key of keys)
                if (this.draft[key] !== this.base?.[key])
                    changes[key] = this.draft[key]
            return changes as Partial<API.Event>
        },

        /*  whether settings were changed  */
        dirty (): boolean {
            return Object.keys(this.changes).length > 0
        },

        /*  the validation errors of the settings, as message keys  */
        errors (): Partial<Record<Key, string>> {
            const d = this.draft
            const errors: Partial<Record<Key, string>> = {}
            if (String(d.title ?? "").trim() === "")
                errors.title = "validation.required"
            if (String(d.end ?? "") <= String(d.begin ?? ""))
                errors.end = "validation.period"
            for (const key of [ "chatThrottling", "questionsThrottling" ] as const)
                if (!Number.isInteger(d[key]) || (d[key] as number) < 1)
                    errors[key] = "validation.positive"
            if (!Number.isInteger(d.authTokenValidity) || (d.authTokenValidity as number) < 1)
                errors.authTokenValidity = "validation.positive"
            if (!validPattern(String(d.accessEmailPattern ?? "")))
                errors.accessEmailPattern = "validation.pattern"
            for (const key of [ "appURL", "appAdminURL" ] as const) {
                const value = String(d[key] ?? "")
                if ((value !== "" || (key === "appURL" && d.appEnabled === true)) && !/^https?:\/\/\S+$/.test(value))
                    errors[key] = "validation.url"
            }
            return errors
        }
    },
    watch: {
        /*  take over a loaded or changed event unless the form holds changes  */
        revision: {
            handler () {
                if (!this.dirty)
                    this.reset()
            },
            immediate: true
        }
    },
    methods: {
        /*  reset the form to the event  */
        reset (): void {
            const draft: Partial<Record<Key, string | number | boolean>> = {}
            for (const key of keys)
                draft[key] = this.event?.[key]
            this.draft = draft
            this.base  = this.event
        },

        /*  set a text setting from an input  */
        setText (key: Key, event: Event): void {
            this.draft[key] = (event.target as HTMLInputElement).value
        },

        /*  save the changed settings  */
        async save (): Promise<void> {
            if (await updateEvent(this.changes))
                notify(this.$t("manager.saved"))
        },

        /*  trigger a transition of the event lifecycle  */
        lifecycle (operation: API.EventTransition): void {
            transitionEvent(operation).catch(() => {})
        },

        /*  perform an irreversible action after a second click  */
        confirmed (action: "finish" | "delete"): void {
            if (this.confirming !== action) {
                this.confirming = action
                setTimeout(() => {
                    if (this.confirming === action)
                        this.confirming = null
                }, 4000)
                return
            }
            this.confirming = null
            if (action === "finish")
                this.lifecycle("finish")
            else
                deleteEvent().catch(() => {})
        },

        /*  return from the event to the overview of the administrator  */
        back (): void {
            globalThis.location.hash = "#/"
        },

        /*  copy the access URL  */
        copy (): void {
            navigator.clipboard.writeText(this.url).then(() => {
                notify(this.$t("manager.copied"))
            }).catch(() => {})
        },

        /*  download the portable event (SPEC-FR event-portability)  */
        async downloadEvent (): Promise<void> {
            const yaml = await exportEvent()
            if (yaml !== undefined)
                Excel.download(new Blob([ yaml ], { type: "application/yaml" }), `event-${this.event!.eventId}.yaml`)
        },

        /*  download the attendee inputs of the finished event (SPEC-FR export-inputs)  */
        async downloadMessages (): Promise<void> {
            const messages = await exportMessages()
            if (messages !== undefined)
                Excel.download(await Excel.writeMessages(messages), `messages-${this.event!.eventId}.xlsx`)
        }
    }
})
</script>

