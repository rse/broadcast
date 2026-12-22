<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <TabsRoot class="flex shrink-0 flex-col border-t border-border-light bg-bg-0" v-model="tab" v-if="event !== null">
        <TabsList class="flex items-center h-[70px] border-b border-border-light">
            <TabsTrigger class="flex items-center h-full p-4 border-0 border-b-3 border-transparent rounded-none bg-transparent text-body-0 text-text-secondary hover:enabled:border-transparent hover:enabled:text-controls-active data-[state=active]:border-controls-active data-[state=active]:text-controls-active"
                v-for="t of tabs" v-bind:key="t" v-bind:value="t">
                {{ t === "alert" ? $t("board.alert") : $t("board.video") }}
            </TabsTrigger>
        </TabsList>

        <!--  the alert of the presenter, shown while the switch is on (SPEC-UC steer-presenter)  -->
        <TabsContent class="flex flex-col gap-3 p-3 [&[hidden]]:hidden" value="alert">
            <div class="flex items-start min-h-20 border border-border-light rounded-medium focus-within:outline-2 focus-within:outline-acc focus-within:-outline-offset-1">
                <label class="sr-only" v-bind:for="`alert-${uid}`">{{ $t("alert.text") }}</label>
                <textarea class="flex-1 self-stretch min-w-0 min-h-20 py-2 pl-3 pr-0 border-none rounded-none bg-transparent text-body-0 text-text-primary resize-none focus:outline-none"
                    v-bind:id="`alert-${uid}`" v-model="text" v-on:change="update"></textarea>
                <button type="button" class="flex items-center p-2 border-none rounded-large bg-transparent text-icon-default hover:enabled:bg-controls-hover"
                    v-bind:disabled="text === ''" v-bind:aria-label="$t('alert.erase')" v-tippy="$t('alert.erase')" v-on:click="erase">
                    <i class="fas fa-xmark text-(length:--spacing-icon-small)"></i>
                </button>
            </div>
            <div class="flex items-center justify-end gap-1">
                <app-switch v-bind:model-value="raised" v-bind:disabled="!running || (!raised && text.trim() === '')"
                    v-bind:aria-label="$t('alert.toggle')" v-tippy="$t(`alert.${event.presenterAlertState}`)"
                    v-on:update:model-value="toggle" />
            </div>
        </TabsContent>

        <!--  the compact stage and the administration of the embedded app  -->
        <TabsContent class="flex flex-col gap-3 p-3 [&[hidden]]:hidden" value="video">
            <app-stage v-bind:compact="true"></app-stage>
            <a class="text-acc-fg text-body-minus-1" v-if="event.appEnabled && event.appAdminURL !== ''"
                v-bind:href="event.appAdminURL" target="_blank" rel="noopener">
                <i class="fas fa-up-right-from-square"></i>
                {{ $t("board.appAdmin", { title: event.appTitle !== "" ? event.appTitle : $t("tab.app") }) }}
            </a>
        </TabsContent>
    </TabsRoot>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { TabsRoot, TabsList, TabsTrigger, TabsContent } from "reka-ui"
import type { API }         from "broadcast-common"
import { state, full, updateEvent } from "../app-store.js"
import AppStage             from "./app-stage.vue"
import AppSwitch            from "./widgets/app-switch.vue"

/*  the unique ids of the alert fields  */
let uids = 0

/*  the alert panel of the moderators (Figma "presenter_alert_input"): the
    message to the presenter with its switch, and the compact video  */
export default defineComponent({
    name: "AppAlert",
    components: { TabsRoot, TabsList, TabsTrigger, TabsContent, AppStage, AppSwitch },
    data () {
        return {
            s:    state,
            uid:  ++uids,
            tabs: [ "alert", "video" ] as const,
            tab:  "alert",
            text: ""
        }
    },
    computed: {
        /*  the full event the moderator reads  */
        event (): API.Event | null {
            return full(this.s.event) ? this.s.event : null
        },

        /*  whether the moderator may steer the presenter  */
        running (): boolean {
            return this.event?.state === "running"
        },

        /*  whether the alert is shown to the presenter  */
        raised (): boolean {
            return this.event?.presenterAlertState === "raised"
        }
    },
    watch: {
        /*  take over the alert text of the event  */
        "event.presenterAlert": {
            handler (text: string | undefined) {
                this.text = text ?? ""
            },
            immediate: true
        }
    },
    methods: {
        /*  raise or clear the alert by the switch  */
        toggle (on: boolean): void {
            if (on)
                this.raise()
            else
                this.clear()
        },

        /*  raise the alert of the presenter  */
        raise (): void {
            updateEvent({ presenterAlert: this.text.trim(), presenterAlertState: "raised" }).catch(() => {})
        },

        /*  clear the alert of the presenter  */
        clear (): void {
            updateEvent({ presenterAlertState: "unraised" }).catch(() => {})
        },

        /*  pass a changed text of a raised alert on to the presenter  */
        update (): void {
            if (this.running && this.raised && this.text.trim() !== "")
                this.raise()
        },

        /*  erase the text, which also clears a raised alert  */
        erase (): void {
            this.text = ""
            if (this.running && this.raised)
                this.clear()
        }
    }
})
</script>
