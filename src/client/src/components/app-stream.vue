<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex flex-1 flex-col gap-6 min-h-0">
        <div class="relative flex flex-1 flex-col min-h-0">
            <!--  the jump indicator of the messages arriving while the user reads further up  -->
            <div class="absolute bottom-2 left-0 z-5 flex items-center rounded-small bg-primitiv-blue-5 drop-shadow-[0_4px_4px_rgb(0_0_0/25%)]"
                v-if="unread > 0">
                <button type="button" class="flex items-center gap-2 py-0 pl-1 pr-2 border-none rounded-large bg-transparent text-body-minus-1 italic text-text-inverted hover:enabled:border-none"
                    v-on:click="toBottom">
                    <i class="fas fa-arrow-down text-(length:--spacing-icon-small)"></i>
                    {{ $t(type === "Question" ? "stream.unreadQuestions" : "stream.unread", { count: unread }, unread) }}
                </button>
                <button type="button" class="flex items-center justify-center size-8 p-2 border-none rounded-small bg-transparent text-text-inverted hover:enabled:border-none"
                    v-bind:aria-label="$t('stream.dismiss')" v-on:click="unread = 0">
                    <i class="fas fa-xmark text-(length:--spacing-icon-small)"></i>
                </button>
            </div>
            <div class="scroll flex flex-1 flex-col gap-6 pt-px pl-px pr-1 pb-3" ref="list" v-on:scroll="onScroll">
                <div class="py-8 text-text-tertiary text-center" v-if="messages.length === 0">{{ $t("stream.empty") }}</div>
                <app-message v-for="message of settled" v-bind:key="message.messageId"
                    v-bind:message="message" v-bind:quoted="quotedOf(message)"
                    v-bind:can-like="likeable(message)" v-bind:can-reply="replyable(message)"
                    v-bind:highlight="message.messageId === highlighted"
                    v-bind:fresh="fresh.includes(message.messageId)"
                    v-on:reply="$emit('reply', $event)" v-on:jump="jump"></app-message>
            </div>
        </div>

        <!--  the own messages under review or rejected, followed by the authoring  -->
        <div class="flex shrink-0 flex-col gap-4">
            <template v-if="review.length > 0">
                <div class="flex items-center gap-2 text-body-minus-1 text-brown-4 before:content-[''] before:flex-1 before:border-t before:border-brown-4 after:content-[''] after:flex-1 after:border-t after:border-brown-4">
                    {{ $t("stream.review") }}
                </div>
                <div class="scroll flex max-h-[40vh] flex-col gap-4">
                    <app-message v-for="message of review" v-bind:key="message.messageId"
                        v-bind:message="message" v-bind:quoted="quotedOf(message)"
                        v-bind:can-reply="replyable(message)" v-bind:dismissible="true"
                        v-on:reply="$emit('reply', $event)" v-on:jump="jump"
                        v-on:dismiss="dismissed.push($event.messageId)"></app-message>
                </div>
            </template>
            <slot></slot>
        </div>
    </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import type { API }         from "broadcast-common"
import { state, role, type Message } from "../app-store.js"
import AppMessage           from "./app-message.vue"

/*  the states in which a message is visible to every attendee  */
const visibleStates = new Set([ "accepted", "forwarded", "answered", "suspended" ])

/*  a live message stream (SPEC-DP message-stream): the settled messages in
    their creation order, the own pending and rejected ones below an "under
    review" divider (SPEC-IC moderation-gated) above the authoring, and a
    jump indicator for the messages arriving while the user reads further
    up, which stay marked as new until the user reaches the bottom  */
export default defineComponent({
    name: "AppStream",
    components: { AppMessage },
    props: {
        messages: { type: Array as PropType<Message[]>, required: true },
        type:     { type: String as PropType<API.MessageType>, default: "Chat" },
        replies:  { type: Boolean, default: false }
    },
    emits: [ "reply" ],
    data () {
        return {
            s:           state,
            atBottom:    true,
            unread:      0,
            fresh:       [] as string[],
            dismissed:   [] as string[],
            known:       new Set<string>(),
            highlighted: null as string | null
        }
    },
    computed: {
        /*  the messages which passed the moderation  */
        settled (): Message[] {
            return this.messages.filter((m) => !this.reviewed(m))
        },

        /*  the own messages awaiting the moderation decision or rejected and not yet dismissed  */
        review (): Message[] {
            return this.messages.filter((m) => this.reviewed(m) && !this.dismissed.includes(m.messageId))
        }
    },
    watch: {
        /*  follow new messages while at the bottom, else count and mark them  */
        "messages.length" () {
            const arrived = this.messages.filter((m) => !this.known.has(m.messageId))
            for (const m of arrived)
                this.known.add(m.messageId)
            if (arrived.length === 0)
                return
            if (this.atBottom)
                this.$nextTick(() => { this.toBottom() })
            else {
                this.unread += arrived.length
                this.fresh.push(...arrived.map((m) => m.messageId))
            }
        }
    },
    created () {
        for (const m of this.messages)
            this.known.add(m.messageId)
    },
    mounted () {
        this.toBottom()
    },
    methods: {
        /*  whether a message is an own one still under review or rejected  */
        reviewed (message: Message): boolean {
            return message.own === true && (message.state === "pending" || message.state === "rejected")
        },

        /*  whether the session may like a message (SPEC-AM attendee-like)  */
        likeable (message: Message): boolean {
            return role() === "attendee" && message.own !== true && message.type !== "Support"
                && message.edited !== "deleted" && visibleStates.has(message.state)
                && this.s.event?.state === "running"
        },

        /*  whether the session may reply to a message (SPEC-FR replies, answer-inputs)  */
        replyable (message: Message): boolean {
            return this.replies && message.edited !== "deleted" && message.state === "accepted"
        },

        /*  the message a reply answers  */
        quotedOf (message: Message): Message | undefined {
            return message.replyToId === null ? undefined :
                this.s.messages.find((m) => m.messageId === message.replyToId)
        },

        /*  track whether the user reads at the bottom  */
        onScroll (): void {
            const list = this.$refs.list as HTMLElement
            this.atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 40
            if (this.atBottom) {
                this.unread = 0
                this.fresh  = []
            }
        },

        /*  scroll to the newest message  */
        toBottom (): void {
            const list = this.$refs.list as HTMLElement | undefined
            if (list !== undefined)
                list.scrollTop = list.scrollHeight
            this.unread = 0
        },

        /*  jump to a quoted message and highlight it briefly  */
        jump (messageId: string): void {
            document.querySelector(`#message-${messageId}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
            this.highlighted = messageId
            setTimeout(() => { this.highlighted = null }, 1500)
        }
    }
})
</script>
