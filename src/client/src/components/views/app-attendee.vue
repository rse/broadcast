<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex gap-4 box-border h-full p-4 max-lg:flex-col max-lg:h-auto" v-if="s.event !== null">
        <!--  the stage is stacked above the sidebar on small screens (SPEC-DP video-sidebar)  -->
        <app-stage class="flex-[1.6] min-w-0 self-start max-lg:self-stretch"></app-stage>
        <aside class="flex flex-1 flex-col min-w-80 min-h-0 max-lg:min-w-0 max-lg:h-[70vh]" v-if="tabs.length > 0 && !s.anonymous">
            <TabsRoot class="flex flex-1 flex-col min-h-0" v-model="tab">
                <TabsList class="tab-list">
                    <TabsTrigger class="tab-trigger" v-for="t of tabs" v-bind:key="t.value" v-bind:value="t.value">
                        {{ t.label }}
                    </TabsTrigger>
                </TabsList>

                <!--  the embedded app of the event (SPEC-FR embedded-app)  -->
                <TabsContent class="flex flex-1 flex-col gap-2 min-h-0 pt-3 [&[hidden]]:hidden"
                    value="app" v-if="s.event.appEnabled">
                    <iframe class="flex-1 w-full border border-line rounded-[6px]"
                        v-bind:src="s.event.appURL" v-bind:title="s.event.appTitle"></iframe>
                </TabsContent>

                <!--  the interaction lanes of the event  -->
                <TabsContent class="flex flex-1 flex-col gap-2 min-h-0 pt-3 [&[hidden]]:hidden"
                    v-for="lane of lanes" v-bind:key="lane.value" v-bind:value="lane.value">
                    <div class="flex flex-col gap-3 p-4 border border-line rounded-[6px]" v-if="gated">
                        <div class="html-info" v-html="s.event.interactionInfo"></div>
                        <label class="flex items-center gap-2">
                            <app-checkbox v-model="consent" /> {{ $t("attendee.consent") }}
                        </label>
                        <button class="primary self-end" v-bind:disabled="!consent" v-on:click="accept">{{ $t("attendee.enter") }}</button>
                    </div>
                    <template v-else>
                        <details class="text-[0.85rem]" v-if="s.event.interactionInfo !== ''">
                            <summary class="text-acc-fg cursor-pointer">{{ $t("attendee.info") }}</summary>
                            <div class="html-info" v-html="s.event.interactionInfo"></div>
                        </details>
                        <div class="flex flex-wrap gap-[0.35rem]" v-if="lane.filters.length > 1">
                            <button class="pill" v-for="f of lane.filters" v-bind:key="f"
                                v-bind:class="{ active: filter[lane.value] === f }"
                                v-on:click="filter[lane.value] = f">
                                {{ $t(`filter.${f}`) }}
                            </button>
                        </div>
                        <app-stream v-bind:messages="lane.messages" v-bind:replies="lane.replies"
                            v-on:reply="replyTo = $event"></app-stream>
                        <div class="p-2 text-fg-1 text-[0.85rem] text-center" v-if="s.event.state !== 'running'">{{ $t("attendee.closed") }}</div>
                        <app-composer v-else v-bind:type="lane.type"
                            v-bind:tags="lane.type === 'Question' ? s.tags : []"
                            v-bind:anonymous="lane.anonymous"
                            v-bind:reply-to="lane.type === 'Chat' ? replyTo : null"
                            v-on:cancel-reply="replyTo = null"
                            v-on:sent="replyTo = null"></app-composer>
                    </template>
                </TabsContent>
            </TabsRoot>
        </aside>
    </div>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { TabsRoot, TabsList, TabsTrigger, TabsContent } from "reka-ui"
import type { API }         from "broadcast-common"
import { state, acceptInteraction, type Message } from "../../app-store.js"
import AppStage             from "../app-stage.vue"
import AppStream            from "../app-stream.vue"
import AppComposer          from "../app-composer.vue"
import AppCheckbox          from "../widgets/app-checkbox.vue"

/*  the filters of the interaction lanes (SPEC-UC chat-own-only)  */
type Filter = "all" | "forwarded" | "answered" | "mine"

/*  an interaction lane of the sidebar  */
type Lane = {
    value:     "qa" | "chat" | "support"
    type:      API.MessageType
    filters:   Filter[]
    messages:  Message[]
    replies:   boolean
    anonymous: boolean
}

/*  the screen of the attendee: the stage with a tabbed sidebar of the
    Q&A, the embedded app, the chat, and the support (SPEC-DP video-sidebar),
    where the interaction waits for the acceptance of the interaction
    information the event so requires (SPEC-DP consent-gate)  */
export default defineComponent({
    name: "AppAttendee",
    components: {
        TabsRoot, TabsList, TabsTrigger, TabsContent,
        AppStage, AppStream, AppComposer, AppCheckbox
    },
    data () {
        return {
            s:       state,
            tab:     "",
            consent: false,
            replyTo: null as Message | null,
            filter:  { qa: "all", chat: "all", support: "all" } as Record<Lane["value"], Filter>
        }
    },
    computed: {
        /*  the tabs the event enables  */
        tabs (): { value: string, label: string }[] {
            const event = this.s.event!
            const tabs: { value: string, label: string }[] = []
            if (event.questionsEnabled)
                tabs.push({ value: "qa", label: this.$t("tab.qa") })
            if (event.appEnabled)
                tabs.push({ value: "app", label: event.appTitle === "" ? this.$t("tab.app") : event.appTitle })
            if (event.chatEnabled)
                tabs.push({ value: "chat", label: this.$t("tab.chat") })
            if (event.supportEnabled)
                tabs.push({ value: "support", label: this.$t("tab.support") })
            return tabs
        },

        /*  the interaction lanes the event enables with their filtered messages  */
        lanes (): Lane[] {
            const event = this.s.event!
            const of = (type: API.MessageType, value: Lane["value"]) => {
                const filter = this.filter[value]
                return this.s.messages.filter((m) => m.type === type
                    && (filter === "all"
                    || (filter === "mine" && m.own === true)
                    || (filter === "forwarded" && m.state === "forwarded")
                    || (filter === "answered" && m.state === "answered")))
            }
            const lanes: Lane[] = []
            if (event.questionsEnabled)
                lanes.push({
                    value: "qa", type: "Question", filters: [ "all", "forwarded", "answered", "mine" ],
                    messages: of("Question", "qa"), replies: false, anonymous: event.questionsAllowAnonymous
                })
            if (event.chatEnabled)
                lanes.push({
                    value: "chat", type: "Chat", filters: [ "all", "mine" ],
                    messages: of("Chat", "chat"), replies: event.chatReply, anonymous: event.chatAllowAnonymous
                })
            if (event.supportEnabled)
                lanes.push({
                    value: "support", type: "Support", filters: [ "all" ],
                    messages: of("Support", "support"), replies: false, anonymous: false
                })
            return lanes
        },

        /*  whether the interaction waits for the acceptance of its information  */
        gated (): boolean {
            return this.s.event!.interactionInfoToBeAccepted && !this.s.accepted
        }
    },
    watch: {
        /*  keep the selected tab among the enabled ones  */
        tabs: {
            handler (tabs: { value: string }[]) {
                if (!tabs.some((t) => t.value === this.tab))
                    this.tab = tabs[0]?.value ?? ""
            },
            immediate: true
        }
    },
    methods: {
        /*  accept the interaction information  */
        accept (): void {
            acceptInteraction()
        }
    }
})
</script>

