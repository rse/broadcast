<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="relative flex flex-1 flex-col min-h-0">
        <button class="absolute bottom-2 left-1/2 z-5 border-acc-dark bg-acc-dark text-white italic -translate-x-1/2 hover:enabled:border-acc"
            v-if="unread > 0" v-on:click="toBottom">
            <i class="fas fa-arrow-down"></i>
            {{ $t("stream.unread", { count: unread }, unread) }}
        </button>
        <div class="flex flex-1 flex-col gap-[0.6rem] pt-1 pr-1 pb-2 overflow-y-auto" ref="list" v-on:scroll="onScroll">
            <div class="py-8 text-fg-1 text-center" v-if="messages.length === 0">{{ $t("stream.empty") }}</div>
            <app-message v-for="message of settled" v-bind:key="message.messageId"
                v-bind:message="message" v-bind:quoted="quotedOf(message)"
                v-bind:can-like="likeable(message)" v-bind:can-reply="replyable(message)"
                v-bind:highlight="message.messageId === highlighted"
                v-on:reply="$emit('reply', $event)" v-on:jump="jump"></app-message>
            <template v-if="review.length > 0">
                <div class="flex items-center gap-3 text-mod-fg text-[0.85rem] before:content-[''] before:flex-1 before:border-t before:border-mod-fg after:content-[''] after:flex-1 after:border-t after:border-mod-fg">{{ $t("stream.review") }}</div>
                <app-message v-for="message of review" v-bind:key="message.messageId"
                    v-bind:message="message" v-bind:quoted="quotedOf(message)"></app-message>
            </template>
        </div>
    </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import { state, role, type Message } from "../app-store.js"
import AppMessage           from "./app-message.vue"

/*  the states in which a message is visible to every attendee  */
const visibleStates = new Set([ "accepted", "forwarded", "answered", "suspended" ])

/*  a live message stream (SPEC-DP message-stream): the settled messages in
    their creation order, the own pending ones below an "under review"
    divider (SPEC-IC moderation-gated), and a jump indicator for the
    messages arriving while the user reads further up  */
export default defineComponent({
    name: "AppStream",
    components: { AppMessage },
    props: {
        messages: { type: Array as PropType<Message[]>, required: true },
        replies:  { type: Boolean, default: false }
    },
    emits: [ "reply" ],
    data () {
        return {
            s:           state,
            atBottom:    true,
            unread:      0,
            highlighted: null as string | null
        }
    },
    computed: {
        /*  the messages which passed the moderation  */
        settled (): Message[] {
            return this.messages.filter((m) => !(m.own === true && m.state === "pending"))
        },

        /*  the own messages awaiting the moderation decision  */
        review (): Message[] {
            return this.messages.filter((m) => m.own === true && m.state === "pending")
        }
    },
    watch: {
        /*  follow new messages while at the bottom, else count them  */
        "messages.length" (now: number, before: number) {
            if (now <= before)
                return
            if (this.atBottom)
                this.$nextTick(() => { this.toBottom() })
            else
                this.unread += now - before
        }
    },
    mounted () {
        this.toBottom()
    },
    methods: {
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
            if (this.atBottom)
                this.unread = 0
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

