<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <aside class="flex flex-col min-w-0 min-h-0" v-if="s.event !== null">
        <TabsRoot class="flex flex-1 flex-col gap-6 min-h-0" v-model="tab">
            <TabsList class="flex shrink-0 items-center h-[70px] border-b border-border-light">
                <TabsTrigger class="flex shrink min-w-0 items-center gap-2 h-full p-4 border-0 border-b-3 border-transparent rounded-none bg-transparent text-body-0 text-text-secondary hover:enabled:border-transparent hover:enabled:text-controls-active data-[state=active]:border-controls-active data-[state=active]:text-controls-active"
                    v-for="t of tabs" v-bind:key="t.value" v-bind:value="t.value">
                    <i class="shrink-0 text-(length:--spacing-icon-medium)" v-bind:class="t.icon"></i>
                    <span class="truncate" v-tippy="t.label">{{ t.label }}</span>
                </TabsTrigger>
            </TabsList>

            <!--  the embedded app of the event (SPEC-FR embedded-app)  -->
            <TabsContent class="flex flex-1 flex-col min-h-0 [&[hidden]]:hidden"
                value="app" v-if="s.event.appEnabled">
                <iframe class="flex-1 w-full border border-border-light rounded-small"
                    v-bind:src="s.event.appURL" v-bind:title="s.event.appTitle"></iframe>
            </TabsContent>

            <!--  the interaction lanes of the event  -->
            <TabsContent class="flex flex-1 flex-col gap-6 min-h-0 [&[hidden]]:hidden"
                v-for="lane of lanes" v-bind:key="lane.value" v-bind:value="lane.value">
                <div class="flex flex-col gap-3 p-4 border border-border-light rounded-small bg-bg-0 text-body-0 text-text-primary" v-if="gated">
                    <div class="html-info" v-html="s.event.interactionInfo"></div>
                    <label class="flex items-center gap-2">
                        <app-checkbox v-model="consent" /> {{ $t("attendee.consent") }}
                    </label>
                    <button class="primary self-end" v-bind:disabled="!consent" v-on:click="accept">{{ $t("attendee.enter") }}</button>
                </div>
                <template v-else>
                    <details class="shrink-0 text-body-minus-1 text-text-primary" v-if="s.event.interactionInfo !== ''">
                        <summary class="text-controls-active cursor-pointer">{{ $t("attendee.info") }}</summary>
                        <div class="html-info" v-html="s.event.interactionInfo"></div>
                    </details>

                    <!--  the filters of the lane, each toggling against showing all (SPEC-UC chat-own-only)  -->
                    <div class="flex shrink-0 flex-wrap items-start gap-3" v-if="lane.filters.length > 1">
                        <app-tag interactive v-for="f of lane.filters.filter((f) => f !== 'all')" v-bind:key="f"
                            v-bind:active="filter[lane.value] === f"
                            v-on:toggle="filter[lane.value] = filter[lane.value] === f ? 'all' : f">
                            {{ $t(f === "mine" && lane.type === "Question" ? "filter.myQuestions" : `filter.${f}`) }}
                        </app-tag>
                    </div>

                    <app-stream v-bind:messages="lane.messages" v-bind:type="lane.type" v-bind:replies="lane.replies"
                        v-on:reply="replyTo = $event">
                        <div class="p-2 text-body-minus-1 text-text-tertiary text-center" v-if="s.event.state !== 'running'">{{ $t("attendee.closed") }}</div>
                        <app-composer v-else v-bind:type="lane.type"
                            v-bind:tags="lane.type === 'Question' ? s.tags : []"
                            v-bind:anonymous="lane.anonymous"
                            v-bind:reply-to="lane.type === 'Chat' ? replyTo : null"
                            v-on:cancel-reply="replyTo = null"
                            v-on:sent="replyTo = null"></app-composer>
                    </app-stream>
                </template>
            </TabsContent>
        </TabsRoot>
    </aside>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { TabsRoot, TabsList, TabsTrigger, TabsContent } from "reka-ui"
import type { API }         from "broadcast-common"
import { state, acceptInteraction, type Message } from "../app-store.js"
import AppStream            from "./app-stream.vue"
import AppComposer          from "./app-composer.vue"
import AppTag               from "./app-tag.vue"
import AppCheckbox          from "./widgets/app-checkbox.vue"

/*  the filters of the interaction lanes (SPEC-UC chat-own-only)  */
type Filter = "all" | "forwarded" | "answered" | "mine"

/*  a tab of the sidebar  */
type Tab = { value: string, label: string, icon: string }

/*  an interaction lane of the sidebar  */
type Lane = {
    value:     "qa" | "chat" | "support"
    type:      API.MessageType
    filters:   Filter[]
    messages:  Message[]
    replies:   boolean
    anonymous: boolean
}

/*  the tabbed sidebar of the attendee (SPEC-DP video-sidebar, Figma
    "sidebar_chat"): the Q&A, the embedded app, the chat, and the support,
    where the interaction waits for the acceptance of the interaction
    information the event so requires (SPEC-DP consent-gate)  */
export default defineComponent({
    name: "AppSidebar",
    components: {
        TabsRoot, TabsList, TabsTrigger, TabsContent,
        AppStream, AppComposer, AppTag, AppCheckbox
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
        tabs (): Tab[] {
            const event = this.s.event!
            const tabs: Tab[] = []
            if (event.questionsEnabled)
                tabs.push({ value: "qa", label: this.$t("tab.qa"), icon: "far fa-comments" })
            if (event.appEnabled)
                tabs.push({ value: "app", label: event.appTitle === "" ? this.$t("tab.app") : event.appTitle, icon: "far fa-hand-pointer" })
            if (event.chatEnabled)
                tabs.push({ value: "chat", label: this.$t("tab.chat"), icon: "far fa-message" })
            if (event.supportEnabled)
                tabs.push({ value: "support", label: this.$t("tab.support"), icon: "far fa-life-ring" })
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
            handler (tabs: Tab[]) {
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
