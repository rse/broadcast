<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex box-border h-full" v-if="event !== null">
        <!--  the stage  -->
        <div class="flex-1 min-w-0 p-4 overflow-y-auto">
            <app-stage></app-stage>
        </div>

        <div class="flex shrink-0 w-[726px] max-w-[55%]">
            <!--  the attendees with a support conversation, and the alert of the presenter  -->
            <div class="flex flex-1 flex-col min-w-0 border-x border-border-light">
                <div class="flex flex-1 flex-col gap-4 min-h-0 p-4">
                    <div class="flex flex-col gap-1">
                        <label class="text-body-minus-1 text-text-secondary" for="support-search">{{ $t("support.search") }}</label>
                        <app-editable id="support-search" v-model="search" icon="fas fa-magnifying-glass"
                            v-bind:placeholder="$t('support.name')" />
                    </div>
                    <div class="flex flex-wrap gap-3">
                        <app-tag interactive icon="fas fa-check" v-for="f of states" v-bind:key="f"
                            v-bind:active="filters.includes(f)" v-on:toggle="toggleFilter(f)">
                            {{ $t(`support.${f}`) }}
                        </app-tag>
                    </div>
                    <div class="scroll flex flex-1 flex-col min-h-0 pr-1">
                        <button type="button" class="flex shrink-0 items-center gap-2 w-full p-3 border-border-light border-t-0 rounded-none text-body-0 text-left first:border-t first:rounded-t-small hover:enabled:border-border-light hover:enabled:bg-controls-hover"
                            v-for="c of shown" v-bind:key="c.key"
                            v-bind:class="[ c.key === current?.key ? 'bg-bg-0' : 'bg-bg-1', c.unanswered > 0 ? 'font-bold text-text-primary' : 'text-text-secondary' ]"
                            v-bind:aria-pressed="c.key === current?.key" v-on:click="select(c.key)">
                            <span class="flex-1 min-w-0 truncate">{{ formatTime(c.last) }} {{ c.name }}</span>
                            <span class="flex shrink-0 items-center justify-center min-w-[18px] px-1 rounded-[4px] bg-controls-hover text-body-minus-2 font-medium text-text-primary"
                                v-if="c.unanswered > 0" v-tippy="$t('support.unread', { count: c.unanswered }, c.unanswered)">{{ c.unanswered }}</span>
                        </button>
                        <div class="py-8 text-text-tertiary text-center" v-if="shown.length === 0">{{ $t("support.none") }}</div>
                    </div>
                </div>
                <app-alert></app-alert>
            </div>

            <!--  the conversation with the selected attendee (SPEC-UC support-request)  -->
            <div class="flex flex-1 flex-col justify-end min-w-0 p-4">
                <div class="h-16 shrink-0"></div>
                <div class="scroll flex flex-1 flex-col gap-6 min-h-0 pr-1 pb-2" ref="list">
                    <template v-if="current !== null">
                        <app-message v-for="message of current.messages" v-bind:key="message.messageId"
                            v-bind:message="message" v-bind:quoted="quotedOf(message)"
                            v-bind:tint="fromAttendee(message) ? 'own' : 'moderator'"
                            v-bind:can-reply="fromAttendee(message) && message.state === 'accepted' && message.edited !== 'deleted'"
                            v-bind:highlight="message.messageId === highlighted"
                            v-on:reply="replyTo = $event" v-on:jump="jump"></app-message>
                    </template>
                </div>

                <!--  the reply of the moderator to the selected or the latest request (SPEC-AM moderator-author)  -->
                <app-composer v-if="running && target !== null" type="Support"
                    v-bind:reply-to="target" v-bind:moderator="true"
                    v-on:cancel-reply="replyTo = null" v-on:sent="replyTo = null"></app-composer>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { DateTime }         from "luxon"
import type { API }         from "broadcast-common"
import { state, full, type Message } from "../../app-store.js"
import AppStage             from "../app-stage.vue"
import AppMessage           from "../app-message.vue"
import AppComposer          from "../app-composer.vue"
import AppTag               from "../app-tag.vue"
import AppAlert             from "../app-alert.vue"
import AppEditable          from "../widgets/app-editable.vue"

/*  the answer states of a support conversation  */
const states = [ "unanswered", "answered" ] as const
type Answer = (typeof states)[number]

/*  a support conversation: the requests of one attendee with the
    replies of the moderators, keyed by the attendee  */
type Conversation = {
    key:        string
    name:       string
    messages:   Message[]
    last:       string
    unanswered: number
}

/*  the support screen of the moderators: the stage, the attendees with
    a support conversation, filtered by name and answer state, the alert
    of the presenter, and the conversation with the selected attendee
    (SPEC-UC support-request)  */
export default defineComponent({
    name: "AppSupport",
    components: { AppStage, AppMessage, AppComposer, AppTag, AppAlert, AppEditable },
    data () {
        return {
            s:           state,
            states,
            search:      "",
            filters:     [ "unanswered" ] as Answer[],
            selected:    null as string | null,
            replyTo:     null as Message | null,
            highlighted: null as string | null
        }
    },
    computed: {
        /*  the full event the moderator reads  */
        event (): API.Event | null {
            return full(this.s.event) ? this.s.event : null
        },

        /*  whether the moderator may reply  */
        running (): boolean {
            return this.event?.state === "running"
        },

        /*  the support conversations, the most recently active first, where
            a conversation starts at the support message which does not reply
            to another support message, e.g. a chat moved to the support  */
        conversations (): Conversation[] {
            const byId = new Map(this.s.messages.map((m) => [ m.messageId, m ]))
            const root = (message: Message): Message => {
                let current = message
                while (current.replyToId !== null) {
                    const parent = byId.get(current.replyToId)
                    if (parent === undefined || parent.type !== "Support")
                        break
                    current = parent
                }
                return current
            }
            const groups = new Map<string, Conversation>()
            for (const message of this.s.messages.filter((m) => m.type === "Support")) {
                const start = root(message)
                const key   = start.senderId ?? start.messageId
                let group = groups.get(key)
                if (group === undefined) {
                    group = { key, name: start.senderName, messages: [], last: "", unanswered: 0 }
                    groups.set(key, group)
                }
                group.messages.push(message)
            }
            for (const group of groups.values()) {
                group.messages = group.messages.toSorted((a, b) => a.timestamp.localeCompare(b.timestamp))
                group.last = group.messages.at(-1)?.timestamp ?? ""
                const answered   = group.messages.findLastIndex((m) => !this.fromAttendee(m, group.key))
                group.unanswered = group.messages.slice(answered + 1).filter((m) => this.fromAttendee(m, group.key)).length
            }
            return [ ...groups.values() ].toSorted((a, b) => b.last.localeCompare(a.last))
        },

        /*  the conversations matching the name search and the answer states  */
        shown (): Conversation[] {
            const search = this.search.trim().toLowerCase()
            return this.conversations.filter((c) =>
                (search === "" || c.name.toLowerCase().includes(search))
                && this.filters.includes(c.unanswered > 0 ? "unanswered" : "answered"))
        },

        /*  the selected conversation, else the first shown one  */
        current (): Conversation | null {
            return this.conversations.find((c) => c.key === this.selected) ?? this.shown[0] ?? null
        },

        /*  the request the reply answers: the chosen one, else the latest one of the attendee  */
        target (): Message | null {
            if (this.replyTo !== null)
                return this.replyTo
            return this.current?.messages.findLast((m) => this.fromAttendee(m)) ?? null
        }
    },
    watch: {
        /*  follow new messages of the shown conversation  */
        "current.messages.length" () {
            this.$nextTick(() => { this.toBottom() })
        }
    },
    mounted () {
        this.toBottom()
    },
    methods: {
        /*  format a timestamp as a time of day  */
        formatTime (iso: string): string {
            return DateTime.fromISO(iso).toFormat("HH:mm")
        },

        /*  whether a message stems from the attendee of a conversation, not from a
            moderator, recognized by the default sender name if no sender is known  */
        fromAttendee (message: Message, key?: string): boolean {
            return message.senderId === undefined || message.senderId === null ?
                message.senderName !== "Moderator" : message.senderId === (key ?? this.current?.key)
        },

        /*  the message a reply answers  */
        quotedOf (message: Message): Message | undefined {
            return message.replyToId === null ? undefined :
                this.s.messages.find((m) => m.messageId === message.replyToId)
        },

        /*  restrict the conversations to an answer state or release it again  */
        toggleFilter (answer: Answer): void {
            const i = this.filters.indexOf(answer)
            if (i === -1)
                this.filters.push(answer)
            else
                this.filters.splice(i, 1)
        },

        /*  show the conversation with an attendee  */
        select (key: string): void {
            this.selected = key
            this.replyTo  = null
            this.$nextTick(() => { this.toBottom() })
        },

        /*  scroll to the newest message  */
        toBottom (): void {
            const list = this.$refs.list as HTMLElement | undefined
            if (list !== undefined)
                list.scrollTop = list.scrollHeight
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
