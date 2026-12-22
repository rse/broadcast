<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex shrink-0 flex-col overflow-hidden rounded-small"
        v-bind:class="[ frame, { 'opacity-60': message.edited === 'deleted' } ]">
        <!--  the header: sentiment pre-assessment, time, sender, state, likes, and the actions menu  -->
        <div class="flex items-center h-8 pl-2">
            <div class="flex flex-1 items-center gap-2 min-w-0 h-full text-body-minus-2 text-text-secondary">
                <span class="flex shrink-0 items-center w-[50px] overflow-hidden border rounded-small"
                    v-if="sentiment !== null && message.state === 'pending'"
                    v-bind:class="sentimentClass"
                    v-tippy="$t('card.sentiment', { score: (message.sentimentScore ?? 0).toFixed(2) })">
                    <img class="block size-4" alt="" v-bind:src="sentimentIcon" />
                    <span class="flex-1 text-center">{{ $t(`card.${sentiment}`) }}</span>
                </span>
                <span class="shrink-0 font-[monospace]">{{ time }}</span>
                <span class="flex-1 min-w-0 truncate" v-tippy="message.senderEmail ?? undefined">{{ message.senderName }}</span>
                <span class="shrink-0 font-bold" v-if="message.state !== 'pending'"
                    v-bind:class="stateClass">{{ $t(`state.${message.state}`) }}</span>
            </div>
            <span class="flex shrink-0 items-center gap-2 h-8 px-2 py-1 opacity-50 text-body-minus-2 text-text-primary"
                v-if="message.type !== 'Support'">
                <i class="far fa-thumbs-up text-(length:--spacing-icon-small) text-icon-default"></i>
                {{ message.likes }}
            </span>
            <DropdownMenuRoot v-if="menu">
                <DropdownMenuTrigger class="flex shrink-0 items-center justify-center size-8 p-2 border-none rounded-none bg-transparent text-icon-default hover:enabled:bg-controls-hover"
                    v-bind:aria-label="$t('message.actions')">
                    <i class="fas fa-ellipsis-vertical text-(length:--spacing-icon-small)"></i>
                </DropdownMenuTrigger>
                <DropdownMenuPortal>
                    <DropdownMenuContent class="menu" align="end" v-on:close-auto-focus="keepNoteFocus">
                        <DropdownMenuItem class="menu-item" v-if="annotatable && annotation === '' && !noting"
                            v-on:select="startNote">
                            <i class="fas fa-pen w-4"></i> {{ $t("card.note") }}
                        </DropdownMenuItem>
                        <DropdownMenuItem class="menu-item" v-if="replyable"
                            v-on:select="$emit('reply', message)">
                            <i class="fas fa-reply w-4"></i> {{ $t("message.reply") }}
                        </DropdownMenuItem>

                        <!--  the question tags, editable while the question is accepted or forwarded  -->
                        <DropdownMenuSub v-if="taggable && s.tags.length > 0">
                            <DropdownMenuSubTrigger class="menu-item">
                                <i class="fas fa-tag w-4"></i> {{ $t("card.tags") }}
                            </DropdownMenuSubTrigger>
                            <DropdownMenuPortal>
                                <DropdownMenuSubContent class="menu">
                                    <DropdownMenuCheckboxItem class="menu-item"
                                        v-for="tag of s.tags" v-bind:key="tag.questionTagId"
                                        v-bind:model-value="message.questionTags.includes(tag.questionTagId)"
                                        v-on:update:model-value="toggleTag(tag.questionTagId)"
                                        v-on:select.prevent>
                                        <i class="fas w-4" v-bind:class="message.questionTags.includes(tag.questionTagId) ? 'fa-square-check' : 'fa-square'"></i>
                                        {{ tag.group !== "" ? `${tag.group}: ` : "" }}{{ tag.text }}
                                    </DropdownMenuCheckboxItem>
                                </DropdownMenuSubContent>
                            </DropdownMenuPortal>
                        </DropdownMenuSub>

                        <!--  the transitions the state offers (SPEC-SM Message)  -->
                        <DropdownMenuSub v-if="transitions.length > 0">
                            <DropdownMenuSubTrigger class="menu-item">
                                <i class="fas fa-arrow-right-arrow-left w-4"></i> {{ $t("card.status") }}
                            </DropdownMenuSubTrigger>
                            <DropdownMenuPortal>
                                <DropdownMenuSubContent class="menu">
                                    <DropdownMenuItem class="menu-item"
                                        v-for="t of transitions" v-bind:key="t.key"
                                        v-on:select="t.run">
                                        {{ $t(t.label) }}
                                    </DropdownMenuItem>
                                </DropdownMenuSubContent>
                            </DropdownMenuPortal>
                        </DropdownMenuSub>

                        <!--  the order of the presenter  -->
                        <template v-if="actions && message.state === 'forwarded'">
                            <DropdownMenuItem class="menu-item" v-bind:disabled="first" v-on:select="move(-1)">
                                <i class="fas fa-arrow-up w-4"></i> {{ $t("card.up") }}
                            </DropdownMenuItem>
                            <DropdownMenuItem class="menu-item" v-bind:disabled="last" v-on:select="move(1)">
                                <i class="fas fa-arrow-down w-4"></i> {{ $t("card.down") }}
                            </DropdownMenuItem>
                        </template>
                    </DropdownMenuContent>
                </DropdownMenuPortal>
            </DropdownMenuRoot>
        </div>

        <!--  the quoted original a reply answers, expandable to its whole text  -->
        <div class="flex" v-bind:class="message.state === 'pending' ? 'p-2' : 'px-3 py-2'" v-if="quoted !== undefined">
            <button type="button" class="flex flex-1 items-center gap-2 min-w-0 text-left hover:enabled:border-border-light"
                v-bind:class="message.state === 'pending' ? 'px-2 py-1 border-border-light rounded-small bg-bg-1' : 'p-0 border-none rounded-none bg-transparent'"
                v-bind:aria-expanded="quoteOpen" v-bind:aria-label="$t('card.quote')" v-on:click="quoteOpen = !quoteOpen">
                <span class="self-stretch shrink-0 w-[2px] bg-text-tertiary"></span>
                <span class="flex-1 min-w-0 italic text-body-minus-2 text-text-secondary"
                    v-bind:class="quoteOpen ? 'whitespace-pre-wrap wrap-anywhere' : message.state === 'pending' ? 'truncate' : 'line-clamp-2'">{{ textOf(quoted) }}</span>
                <i class="fas fa-chevron-down shrink-0 text-(length:--spacing-icon-small) text-icon-default transition-transform"
                    v-if="message.state === 'pending'" v-bind:class="{ 'rotate-180': quoteOpen }"></i>
            </button>
        </div>

        <!--  the text in the language of the user, else the original one  -->
        <div class="p-2 text-body-0 text-text-primary whitespace-pre-wrap wrap-anywhere" v-if="message.edited === 'deleted'">{{ $t("message.deleted") }}</div>
        <div class="p-2 text-body-0 text-text-primary whitespace-pre-wrap wrap-anywhere" v-else>
            <span class="mr-[0.35rem] text-body-minus-2 font-bold text-text-secondary" v-if="translated(message)" v-tippy="originalOf(message)">
                {{ $t("message.translated", { lang: message.originalLanguage.toUpperCase() }) }}
            </span>
            {{ textOf(message) }}
            <span class="text-body-minus-2 text-text-tertiary" v-if="message.edited === 'significant'">
                {{ $t("message.edited") }}
            </span>
        </div>

        <!--  the question tags  -->
        <app-tags class="p-2" v-bind:tags="tagTexts"></app-tags>

        <!--  the primary transitions of the state  -->
        <div class="flex items-center justify-end gap-2 px-3 py-2" v-if="actions && (message.state === 'pending' || forwardable)">
            <template v-if="message.state === 'pending'">
                <button type="button" class="flex-1 px-3 py-1 border-border-light rounded-large bg-transparent text-body-minus-1 text-brown-4"
                    v-on:click="act('reject')">
                    {{ $t("card.reject") }}
                </button>
                <button type="button" class="flex-1 px-3 py-1 border-controls-active rounded-large bg-controls-active text-body-minus-1 text-text-inverted hover:enabled:bg-primitiv-blue-6"
                    v-on:click="act('accept')">
                    {{ $t("card.accept") }}
                </button>
            </template>
            <button type="button" class="flex-1 px-3 py-1 border-controls-active rounded-large bg-controls-active text-body-minus-1 text-text-inverted hover:enabled:bg-primitiv-blue-6"
                v-else v-on:click="act('forward')">
                {{ $t("card.forward") }}
            </button>
        </div>

        <!--  the hint for the presenter of an accepted or forwarded question  -->
        <div class="flex items-start pl-2"
            v-if="annotatable && (annotation !== '' || noting)"
            v-bind:class="message.state === 'forwarded' ? 'rounded-b-small bg-primitiv-blue-1' : 'border-t border-border-light'">
            <input class="flex-1 min-w-0 px-0 py-1 border-none rounded-none bg-transparent text-body-minus-1 text-text-primary focus:outline-none"
                ref="note" v-model="annotation" v-bind:aria-label="$t('card.annotation')"
                v-bind:placeholder="$t('card.annotation')"
                v-on:change="saveAnnotation" v-on:blur="noting = false" />
            <button type="button" class="flex shrink-0 items-center justify-center size-8 p-2 border-none rounded-none bg-transparent text-icon-default hover:enabled:bg-controls-hover"
                v-bind:aria-label="$t('card.annotation')" v-on:click="startNote">
                <i class="fas fa-pen text-(length:--spacing-icon-small)"></i>
            </button>
        </div>
    </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import { DateTime }         from "luxon"
import {
    DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal, DropdownMenuContent,
    DropdownMenuItem, DropdownMenuCheckboxItem,
    DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent
} from "reka-ui"
import type { API }         from "broadcast-common"
import {
    state, transition, annotate, retag, moveToSupport, reorder, type Message
} from "../app-store.js"
import AppTags              from "./app-tags.vue"
import aiSafe               from "../assets/app-ai-safe.svg?url"
import aiIffy               from "../assets/app-ai-iffy.svg?url"
import aiRisk               from "../assets/app-ai-risk.svg?url"

/*  the sentiment band boundaries of the pre-assessment badge  */
const sentimentRisk = -0.1
const sentimentSafe = 0.1

/*  the colors of the sentiment bands and of the states  */
const sentimentClasses = {
    safe: "border-sentiment-good bg-sentiment-good-light text-sentiment-good",
    iffy: "border-brown-4 bg-brown-0 text-sentiment-amber",
    risk: "border-sentiment-bad bg-sentiment-bad-light text-sentiment-bad"
}
const sentimentIcons = { safe: aiSafe, iffy: aiIffy, risk: aiRisk }
const stateClasses: Record<API.MessageState, string> = {
    pending:   "",
    rejected:  "text-brown-4",
    suspended: "text-brown-4",
    accepted:  "text-primitiv-blue-3",
    forwarded: "text-primitiv-blue-3",
    answered:  "text-text-primary"
}

/*  a transition of the actions menu  */
type Transition = { key: string, label: string, run: () => void }

/*  a moderation card (SPEC-DP kanban-board, Figma "question_moderator-view"
    and "chat_message_moderator-view"): the message with its sender, time,
    likes, and sentiment pre-assessment, its primary transition as buttons,
    and all further actions its state offers in a menu (SPEC-SM Message)  */
export default defineComponent({
    name: "AppCard",
    components: {
        DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal, DropdownMenuContent,
        DropdownMenuItem, DropdownMenuCheckboxItem,
        DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent,
        AppTags
    },
    props: {
        message: { type: Object as PropType<Message>, required: true },
        actions: { type: Boolean, default: true },
        first:   { type: Boolean, default: false },
        last:    { type: Boolean, default: false }
    },
    emits: [ "reply" ],
    data () {
        return {
            s:          state,
            annotation: this.message.presenterAnnotation ?? "",
            noting:     false,
            quoteOpen:  false
        }
    },
    computed: {
        /*  the frame of the card: dashed while pending, outlined for a question, else tinted  */
        frame (): string {
            if (this.message.state === "pending")
                return "border border-dashed border-border-dark bg-bg-0"
            return this.message.type === "Question" ? "border border-primitiv-grey-2 bg-bg-0" : "bg-chat-default"
        },

        /*  the creation time  */
        time (): string {
            return DateTime.fromISO(this.message.timestamp).toFormat("HH:mm")
        },

        /*  the band of the sentiment score (SPEC-DR sentiment-threshold)  */
        sentiment (): "safe" | "iffy" | "risk" | null {
            const score = this.message.sentimentScore ?? null
            if (score === null)
                return null
            return score < sentimentRisk ? "risk" : score < sentimentSafe ? "iffy" : "safe"
        },

        /*  the colors of the sentiment badge  */
        sentimentClass (): string {
            return this.sentiment === null ? "" : sentimentClasses[this.sentiment]
        },

        /*  the AI label of the sentiment badge  */
        sentimentIcon (): string {
            return this.sentiment === null ? "" : sentimentIcons[this.sentiment]
        },

        /*  the color of the state label  */
        stateClass (): string {
            return stateClasses[this.message.state]
        },

        /*  the message a reply answers  */
        quoted (): Message | undefined {
            return this.message.replyToId === null ? undefined :
                this.s.messages.find((m) => m.messageId === this.message.replyToId)
        },

        /*  the texts of the question tags  */
        tagTexts (): string[] {
            return this.message.questionTags
                .map((id) => this.s.tags.find((tag) => tag.questionTagId === id)?.text)
                .filter((text): text is string => text !== undefined)
        },

        /*  whether the question tags may be changed (SPEC-AM moderator-forward)  */
        taggable (): boolean {
            return this.actions && this.message.type === "Question"
                && (this.message.state === "accepted" || this.message.state === "forwarded")
        },

        /*  whether the presenter hint may be changed (SPEC-AM moderator-forward)  */
        annotatable (): boolean {
            return this.taggable
        },

        /*  whether the question may be forwarded to the presenter  */
        forwardable (): boolean {
            return this.message.state === "accepted" && this.message.type === "Question"
        },

        /*  whether the moderator may reply to the chat or support message  */
        replyable (): boolean {
            return this.actions && this.message.state === "accepted"
                && (this.message.type === "Chat" || this.message.type === "Support")
        },

        /*  the transitions the state offers in the menu (SPEC-SM Message)  */
        transitions (): Transition[] {
            if (!this.actions)
                return []
            const of = (key: API.MessageTransition, label: string): Transition =>
                ({ key, label, run: () => { this.act(key) } })
            const m = this.message
            if (m.state === "pending")
                return [ of("accept", "card.accept"), of("reject", "card.reject") ]
            if (m.state === "accepted" && m.type === "Question")
                return [ of("forward", "card.forward") ]
            if (m.state === "accepted" && m.type === "Chat" && this.s.event?.supportEnabled === true)
                return [ { key: "support", label: "card.support", run: () => { this.toSupport() } } ]
            if (m.state === "forwarded")
                return [ of("answer", "card.answer"), of("suspend", "card.suspend") ]
            return []
        },

        /*  whether the actions menu has any entry  */
        menu (): boolean {
            return this.annotatable || this.replyable || this.transitions.length > 0
        }
    },
    watch: {
        /*  take over a changed hint of another moderator  */
        "message.presenterAnnotation" (annotation: string | undefined) {
            this.annotation = annotation ?? ""
        }
    },
    methods: {
        /*  the text of a message in the language of the user, else the original one  */
        textOf (message: Message): string {
            return (message.texts.find((t) => t.language === this.s.language) ??
                message.texts.find((t) => t.language === message.originalLanguage))?.text ?? ""
        },

        /*  whether the shown text of a message is an AI translation (SPEC-IC privacy-identity)  */
        translated (message: Message): boolean {
            return message.originalLanguage !== this.s.language
                && message.texts.some((t) => t.language === this.s.language)
        },

        /*  the original text of a message  */
        originalOf (message: Message): string {
            return message.texts.find((t) => t.language === message.originalLanguage)?.text ?? ""
        },

        /*  trigger a transition of the message  */
        act (operation: API.MessageTransition): void {
            transition(this.message, operation).catch(() => {})
        },

        /*  move the chat message to the support lane  */
        toSupport (): void {
            moveToSupport(this.message).catch(() => {})
        },

        /*  move the forwarded question within the order of the presenter  */
        move (delta: -1 | 1): void {
            reorder(this.message, delta).catch(() => {})
        },

        /*  add or remove a question tag  */
        toggleTag (questionTagId: string): void {
            const tags = this.message.questionTags.includes(questionTagId) ?
                this.message.questionTags.filter((id) => id !== questionTagId) :
                [ ...this.message.questionTags, questionTagId ]
            retag(this.message, tags).catch(() => {})
        },

        /*  open the presenter hint for editing  */
        startNote (): void {
            this.noting = true
            this.$nextTick(() => { (this.$refs.note as HTMLInputElement | undefined)?.focus() })
        },

        /*  keep the focus in the opened presenter hint when the menu closes  */
        keepNoteFocus (event: Event): void {
            if (this.noting)
                event.preventDefault()
        },

        /*  save the changed presenter hint  */
        saveAnnotation (): void {
            if (this.annotation !== (this.message.presenterAnnotation ?? ""))
                annotate(this.message, this.annotation).catch(() => {})
        }
    }
})
</script>
