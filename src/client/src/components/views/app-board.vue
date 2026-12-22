<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex gap-4 box-border h-full p-4" v-if="event !== null">
        <aside class="flex shrink-0 flex-col gap-3 w-96 overflow-y-auto">
            <app-stage v-bind:compact="mode === 'chat'"></app-stage>
            <a class="text-acc-fg text-[0.9rem]" v-if="event.appEnabled && event.appAdminURL !== ''"
                v-bind:href="event.appAdminURL" target="_blank" rel="noopener">
                <i class="fas fa-up-right-from-square"></i>
                {{ $t("board.appAdmin", { title: event.appTitle !== "" ? event.appTitle : $t("tab.app") }) }}
            </a>

            <!--  the alert of the presenter (SPEC-UC steer-presenter)  -->
            <div class="flex flex-col gap-[0.4rem] p-3 border border-line rounded-[6px]" v-if="mode === 'qa'">
                <div class="flex items-center justify-between">
                    <span class="label">{{ $t("board.alert") }}</span>
                    <span class="chip" v-bind:class="{ 'bg-warn-bg text-warn-fg': event.presenterAlertState === 'raised' }">{{ $t(`alert.${event.presenterAlertState}`) }}</span>
                </div>
                <textarea rows="2" v-model="alertText" v-bind:disabled="!running"></textarea>
                <div class="flex justify-end gap-2">
                    <button v-bind:disabled="!running || event.presenterAlertState === 'unraised'" v-on:click="clearAlert">
                        {{ $t("board.clear") }}
                    </button>
                    <button class="primary" v-bind:disabled="!running || alertText.trim() === ''" v-on:click="raiseAlert">
                        {{ $t("board.raise") }}
                    </button>
                </div>
            </div>

            <!--  the authoring of the moderator (SPEC-AM moderator-author)  -->
            <app-composer v-if="running"
                v-bind:type="mode === 'qa' ? 'Question' : replyTo?.type === 'Support' ? 'Support' : 'Chat'"
                v-bind:tags="mode === 'qa' ? s.tags : []"
                v-bind:reply-to="replyTo" v-bind:moderator="true"
                v-on:cancel-reply="replyTo = null" v-on:sent="replyTo = null"></app-composer>
        </aside>

        <section class="flex flex-1 flex-col gap-3 min-w-0">
            <div class="flex flex-wrap items-center gap-[0.4rem]">
                <div class="segmented">
                    <button v-for="order of orders" v-bind:key="order"
                        v-bind:class="{ active: sort === order }" v-on:click="sort = order">
                        {{ $t(`board.sort.${order}`) }}
                    </button>
                </div>
                <template v-if="mode === 'qa'">
                    <button class="pill" v-for="tag of s.tags" v-bind:key="tag.questionTagId"
                        v-bind:class="{ active: tagFilter.includes(tag.questionTagId) }"
                        v-on:click="toggleTag(tag.questionTagId)">
                        {{ tag.text }}
                    </button>
                </template>
            </div>
            <div class="flex flex-1 gap-3 min-h-0 overflow-x-auto">
                <div class="flex flex-col gap-2 min-h-0 p-2 rounded-[8px] bg-bg-2" v-for="lane of lanes" v-bind:key="lane.key"
                    v-bind:class="collapsed[lane.key] === true ? 'flex-0 min-w-40' : 'flex-1 min-w-64'">
                    <button class="flex justify-between px-2 py-1 border-none rounded-[4px] bg-transparent text-fg-4 font-bold"
                        v-on:click="collapsed[lane.key] = collapsed[lane.key] !== true">
                        <span>{{ $t(`lane.${lane.key}`) }}</span>
                        <span class="text-fg-2">{{ lane.messages.length }}</span>
                    </button>
                    <div class="flex flex-1 flex-col gap-2 overflow-y-auto" v-if="collapsed[lane.key] !== true">
                        <app-card v-for="(message, i) of lane.messages" v-bind:key="message.messageId"
                            v-bind:message="message" v-bind:first="i === 0" v-bind:last="i === lane.messages.length - 1"
                            v-on:reply="replyTo = $event"></app-card>
                    </div>
                </div>
            </div>
        </section>
    </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import type { API }         from "broadcast-common"
import { state, full, ordered, updateEvent, type Message } from "../../app-store.js"
import AppStage             from "../app-stage.vue"
import AppCard              from "../app-card.vue"
import AppComposer          from "../app-composer.vue"

/*  the orders of the lanes  */
const orders = [ "newest", "oldest", "likes" ] as const
type Order = (typeof orders)[number]
const comparators: Record<Order, (a: Message, b: Message) => number> = {
    newest: (a, b) => b.timestamp.localeCompare(a.timestamp),
    oldest: (a, b) => a.timestamp.localeCompare(b.timestamp),
    likes:  (a, b) => b.likes - a.likes
}

/*  the lanes of the boards: the moderation states of the chat with the
    support conversations, and the lifecycle states of the questions  */
type LaneKey = API.MessageState | "support"
const laneKeys: Record<"chat" | "qa", LaneKey[]> = {
    chat: [ "rejected", "pending", "accepted", "support" ],
    qa:   [ "rejected", "pending", "accepted", "suspended", "forwarded", "answered" ]
}

/*  the moderation board of the chat or the Q&A (SPEC-DP kanban-board),
    with the stage, the alert of the presenter, and the authoring of the
    moderator beside it  */
export default defineComponent({
    name: "AppBoard",
    components: { AppStage, AppCard, AppComposer },
    props: {
        mode: { type: String as PropType<"chat" | "qa">, required: true }
    },
    data () {
        return {
            s:         state,
            orders,
            sort:      "newest" as Order,
            tagFilter: [] as string[],
            collapsed: {} as Record<string, boolean>,
            replyTo:   null as Message | null,
            alertText: ""
        }
    },
    computed: {
        /*  the full event the moderator reads  */
        event (): API.Event | null {
            return full(this.s.event) ? this.s.event : null
        },

        /*  whether the moderator may steer the presenter and author messages  */
        running (): boolean {
            return this.event?.state === "running"
        },

        /*  the lanes with their filtered and ordered cards  */
        lanes (): { key: LaneKey, messages: Message[] }[] {
            const type: API.MessageType = this.mode === "chat" ? "Chat" : "Question"
            const tagged = (m: Message) =>
                this.tagFilter.length === 0 || m.questionTags.some((id) => this.tagFilter.includes(id))
            return laneKeys[this.mode].map((key) => {
                const messages = this.s.messages.filter((m) =>
                    key === "support" ? m.type === "Support" : (m.type === type && m.state === key && tagged(m)))
                return { key, messages: key === "forwarded" ? ordered(messages) : messages.toSorted(comparators[this.sort]) }
            })
        }
    },
    watch: {
        /*  take over the alert text of the event  */
        "event.presenterAlert": {
            handler (text: string | undefined) {
                this.alertText = text ?? ""
            },
            immediate: true
        }
    },
    methods: {
        /*  restrict the questions to a tag or release the restriction again  */
        toggleTag (questionTagId: string): void {
            const i = this.tagFilter.indexOf(questionTagId)
            if (i === -1)
                this.tagFilter.push(questionTagId)
            else
                this.tagFilter.splice(i, 1)
        },

        /*  raise the alert of the presenter  */
        raiseAlert (): void {
            updateEvent({ presenterAlert: this.alertText.trim(), presenterAlertState: "raised" }).catch(() => {})
        },

        /*  clear the alert of the presenter  */
        clearAlert (): void {
            updateEvent({ presenterAlertState: "unraised" }).catch(() => {})
        }
    }
})
</script>

