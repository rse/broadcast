<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex box-border h-full" v-if="event !== null">
        <!--  the stage of the chat moderation, with the administration of the embedded app  -->
        <aside class="flex shrink-0 flex-col gap-3 w-[700px] max-w-[40%] p-4 overflow-y-auto" v-if="mode === 'chat'">
            <app-stage></app-stage>
            <a class="text-acc-fg text-body-minus-1" v-if="event.appEnabled && event.appAdminURL !== ''"
                v-bind:href="event.appAdminURL" target="_blank" rel="noopener">
                <i class="fas fa-up-right-from-square"></i>
                {{ $t("board.appAdmin", { title: event.appTitle !== "" ? event.appTitle : $t("tab.app") }) }}
            </a>
        </aside>

        <!--  the lanes of the moderation states (SPEC-DP kanban-board)  -->
        <section class="flex flex-1 min-w-0 overflow-x-auto" v-bind:class="{ 'border-l border-border-light': mode === 'chat' }">
            <div class="flex flex-col min-h-0 border-r border-border-light last:border-r-0" v-for="lane of lanes" v-bind:key="lane.key"
                v-bind:class="[ laneClasses[lane.key], collapsed[lane.key] === true ? 'flex-0 min-w-40' : 'flex-1 min-w-60' ]">
                <div class="flex flex-1 flex-col gap-6 min-h-0 p-4">
                    <!--  the state with the number of its cards, collapsing the lane on a click  -->
                    <button type="button" class="flex items-center gap-2 p-0 border-none rounded-none bg-transparent text-left hover:enabled:border-none"
                        v-bind:aria-expanded="collapsed[lane.key] !== true"
                        v-on:click="collapsed[lane.key] = collapsed[lane.key] !== true">
                        <app-tag v-bind:color="tagColors[lane.key]">{{ $t(`state.${lane.key}`) }}</app-tag>
                        <span class="flex-1 text-body-minus-1 text-text-secondary">{{ lane.messages.length }}</span>
                    </button>
                    <template v-if="collapsed[lane.key] !== true">
                        <app-multiselect v-bind:model-value="filters[lane.key]" v-bind:options="lane.options" v-bind:groups="lane.groups"
                            v-bind:label="$t('board.filter')" v-bind:placeholder="$t('board.filter')"
                            v-on:update:model-value="filters[lane.key] = $event" />
                        <div class="flex flex-1 flex-col gap-2 min-h-0">
                            <div class="scroll flex flex-1 flex-col gap-4 min-h-0 pr-1">
                                <app-card v-for="(message, i) of lane.messages" v-bind:key="message.messageId"
                                    v-bind:message="message" v-bind:first="i === 0" v-bind:last="i === lane.messages.length - 1"
                                    v-on:reply="replyTo = $event"></app-card>
                            </div>

                            <!--  the authoring of the moderator (SPEC-AM moderator-author)  -->
                            <app-composer v-if="lane.key === 'accepted' && running"
                                v-bind:type="mode === 'qa' ? 'Question' : replyTo?.type === 'Support' ? 'Support' : 'Chat'"
                                v-bind:tags="mode === 'qa' ? s.tags : []"
                                v-bind:reply-to="replyTo" v-bind:moderator="true"
                                v-on:cancel-reply="replyTo = null" v-on:sent="replyTo = null"></app-composer>
                        </div>
                    </template>
                </div>

                <!--  the alert of the presenter below the forwarded questions (SPEC-UC steer-presenter)  -->
                <app-alert v-if="lane.key === 'forwarded'"></app-alert>
            </div>
        </section>
    </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import type { API }         from "broadcast-common"
import { state, full, ordered, type Message } from "../../app-store.js"
import AppStage             from "../app-stage.vue"
import AppCard              from "../app-card.vue"
import AppComposer          from "../app-composer.vue"
import AppTag               from "../app-tag.vue"
import AppAlert             from "../app-alert.vue"
import AppMultiselect       from "../widgets/app-multiselect.vue"

/*  the orders of the lanes  */
const orders = [ "newest", "oldest", "likes" ] as const
type Order = (typeof orders)[number]
const comparators: Record<Order, (a: Message, b: Message) => number> = {
    newest: (a, b) => b.timestamp.localeCompare(a.timestamp),
    oldest: (a, b) => a.timestamp.localeCompare(b.timestamp),
    likes:  (a, b) => b.likes - a.likes
}

/*  the lanes of the boards: the moderation states of the chat, and the
    lifecycle states of the questions, where the support conversations
    have a view of their own  */
const laneKeys: Record<"chat" | "qa", API.MessageState[]> = {
    chat: [ "rejected", "pending", "accepted" ],
    qa:   [ "rejected", "pending", "accepted", "suspended", "forwarded", "answered" ]
}

/*  the tints of the Q&A lanes and of their state tags  */
const laneTints: Record<API.MessageState, string> = {
    rejected:  "bg-brown-0",
    pending:   "",
    accepted:  "bg-primitiv-blue-0",
    suspended: "bg-brown-0",
    forwarded: "bg-primitiv-blue-0",
    answered:  "bg-primitiv-grey-0"
}
const tagColors: Record<API.MessageState, "grey" | "white" | "brown" | "blue"> = {
    rejected:  "brown",
    pending:   "white",
    accepted:  "blue",
    suspended: "brown",
    forwarded: "blue",
    answered:  "grey"
}

/*  a lane with its filter options and its filtered and ordered cards  */
type Lane = {
    key:      API.MessageState
    options:  { value: string, label: string, group: string }[]
    groups:   { key: string, label: string, single?: boolean }[]
    messages: Message[]
}

/*  the moderation board of the chat or the Q&A (SPEC-DP kanban-board):
    the lanes with their own order and tag filter, the authoring of the
    moderator in the accepted lane, the stage beside the chat lanes, and
    the alert of the presenter below the forwarded questions  */
export default defineComponent({
    name: "AppBoard",
    components: { AppStage, AppCard, AppComposer, AppTag, AppAlert, AppMultiselect },
    props: {
        mode: { type: String as PropType<"chat" | "qa">, required: true }
    },
    data () {
        return {
            s:         state,
            tagColors,
            filters:   {} as Record<string, string[]>,
            collapsed: {} as Record<string, boolean>,
            replyTo:   null as Message | null
        }
    },
    computed: {
        /*  the full event the moderator reads  */
        event (): API.Event | null {
            return full(this.s.event) ? this.s.event : null
        },

        /*  whether the moderator may author messages  */
        running (): boolean {
            return this.event?.state === "running"
        },

        /*  the tints of the lanes, in the Q&A only  */
        laneClasses (): Record<string, string> {
            return this.mode === "qa" ? laneTints : {}
        },

        /*  the lanes with their filtered and ordered cards  */
        lanes (): Lane[] {
            const type: API.MessageType = this.mode === "chat" ? "Chat" : "Question"
            return laneKeys[this.mode].map((key) => {
                const sortable = key !== "forwarded"
                const groups: Lane["groups"] = []
                const options: Lane["options"] = []
                if (sortable) {
                    groups.push({ key: "sort", label: this.$t("board.order"), single: true })
                    options.push(...orders.map((order) => ({ value: `sort:${order}`, label: this.$t(`board.sort.${order}`), group: "sort" })))
                }
                if (this.mode === "qa" && this.s.tags.length > 0) {
                    groups.push({ key: "tag", label: this.$t("board.tags") })
                    options.push(...this.s.tags.map((tag) => ({ value: `tag:${tag.questionTagId}`, label: tag.text, group: "tag" })))
                }
                const filter  = this.filters[key] ?? []
                const order   = (filter.find((v) => v.startsWith("sort:"))?.slice(5) ?? "newest") as Order
                const tagIds  = filter.filter((v) => v.startsWith("tag:")).map((v) => v.slice(4))
                const matches = this.s.messages.filter((m) => m.type === type && m.state === key
                    && (tagIds.length === 0 || m.questionTags.some((id) => tagIds.includes(id))))
                return { key, options, groups, messages: sortable ? matches.toSorted(comparators[order]) : ordered(matches) }
            })
        }
    },
    watch: {
        /*  start every sortable lane with the newest cards first  */
        mode: {
            handler (mode: "chat" | "qa") {
                for (const key of laneKeys[mode])
                    this.filters[key] ??= key === "forwarded" ? [] : [ "sort:newest" ]
            },
            immediate: true
        }
    }
})
</script>
