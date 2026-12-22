<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex flex-col gap-[0.4rem] px-3 py-[0.6rem] border border-line rounded-[6px]"
        v-bind:class="[ message.state === 'rejected' ? 'bg-reject-bg' : 'bg-bg-1', { 'border-dashed': message.state === 'pending', 'opacity-60': message.edited === 'deleted' } ]">
        <div class="flex items-center gap-2 text-[0.8rem] text-fg-2">
            <span class="font-bold text-fg-3" v-tippy="message.senderEmail ?? undefined">{{ message.senderName }}</span>
            <span class="font-[monospace]">{{ time }}</span>
            <span class="chip" v-if="sentiment !== null"
                v-bind:class="sentiment === 'safe' ? 'bg-safe text-white' : sentiment === 'iffy' ? 'bg-iffy text-black' : 'bg-risk text-white'"
                v-tippy="$t('card.sentiment', { score: (message.sentimentScore ?? 0).toFixed(2) })">{{ $t(`card.${sentiment}`) }}</span>
            <span class="flex-1"></span>
            <span>{{ message.originalLanguage.toUpperCase() }}</span>
            <span v-if="message.type !== 'Support'"><i class="far fa-thumbs-up"></i> {{ message.likes }}</span>
        </div>
        <div class="pl-2 border-l-2 border-fg-1 text-fg-2 text-[0.8rem] italic truncate" v-if="quoted !== undefined">{{ textOf(quoted) }}</div>
        <div class="text-fg-4 whitespace-pre-wrap wrap-anywhere" v-if="message.edited === 'deleted'">{{ $t("message.deleted") }}</div>
        <div class="text-fg-4 whitespace-pre-wrap wrap-anywhere" v-else>
            <span class="mr-[0.35rem] text-[0.75rem] font-bold text-fg-2" v-if="translated(message)" v-tippy="originalOf(message)">
                {{ $t("message.translated", { lang: message.originalLanguage.toUpperCase() }) }}
            </span>
            {{ textOf(message) }}
            <span class="text-[0.75rem] text-fg-1" v-if="message.edited === 'significant'">
                {{ $t("message.edited") }}
            </span>
        </div>

        <!--  the question tags, editable while the question is accepted or forwarded  -->
        <div class="flex flex-wrap items-center gap-[0.35rem]" v-if="message.type === 'Question' && (tagTexts.length > 0 || taggable)">
            <span class="chip" v-for="tag of tagTexts" v-bind:key="tag">{{ tag }}</span>
            <DropdownMenuRoot v-if="taggable && s.tags.length > 0">
                <DropdownMenuTrigger class="px-[0.4rem] py-[0.1rem] border-none bg-transparent text-fg-2" v-bind:aria-label="$t('card.tags')">
                    <i class="fas fa-tag"></i>
                </DropdownMenuTrigger>
                <DropdownMenuPortal>
                    <DropdownMenuContent class="menu" align="start">
                        <DropdownMenuCheckboxItem class="menu-item"
                            v-for="tag of s.tags" v-bind:key="tag.questionTagId"
                            v-bind:model-value="message.questionTags.includes(tag.questionTagId)"
                            v-on:update:model-value="toggleTag(tag.questionTagId)">
                            <i class="fas" v-bind:class="message.questionTags.includes(tag.questionTagId) ? 'fa-square-check' : 'fa-square'"></i>
                            {{ tag.group !== "" ? `${tag.group}: ` : "" }}{{ tag.text }}
                        </DropdownMenuCheckboxItem>
                    </DropdownMenuContent>
                </DropdownMenuPortal>
            </DropdownMenuRoot>
        </div>

        <!--  the hint for the presenter of an accepted or forwarded question  -->
        <input class="px-2 py-1 text-[0.85rem]" v-if="annotatable" v-model="annotation"
            v-bind:placeholder="$t('card.annotation')"
            v-on:change="saveAnnotation" />

        <div class="flex items-center justify-end gap-[0.4rem]" v-if="actions">
            <template v-if="message.state === 'pending'">
                <button class="danger px-3 py-[0.2rem] text-[0.85rem]" v-on:click="act('reject')">{{ $t("card.reject") }}</button>
                <button class="primary px-3 py-[0.2rem] text-[0.85rem]" v-on:click="act('accept')">{{ $t("card.accept") }}</button>
            </template>
            <template v-else-if="message.state === 'accepted' && message.type === 'Question'">
                <button class="primary px-3 py-[0.2rem] text-[0.85rem]" v-on:click="act('forward')">{{ $t("card.forward") }}</button>
            </template>
            <template v-else-if="message.state === 'accepted' && message.type === 'Chat'">
                <button class="px-3 py-[0.2rem] text-[0.85rem]" v-if="s.event?.supportEnabled" v-on:click="toSupport">{{ $t("card.support") }}</button>
                <button class="px-3 py-[0.2rem] text-[0.85rem]" v-on:click="$emit('reply', message)">{{ $t("message.reply") }}</button>
            </template>
            <template v-else-if="message.state === 'accepted' && message.type === 'Support'">
                <button class="px-3 py-[0.2rem] text-[0.85rem]" v-on:click="$emit('reply', message)">{{ $t("message.reply") }}</button>
            </template>
            <template v-else-if="message.state === 'forwarded'">
                <button class="icon px-3 py-[0.2rem] text-[0.85rem]" v-bind:disabled="first" v-bind:aria-label="$t('card.up')" v-on:click="move(-1)">
                    <i class="fas fa-arrow-up"></i>
                </button>
                <button class="icon px-3 py-[0.2rem] text-[0.85rem]" v-bind:disabled="last" v-bind:aria-label="$t('card.down')" v-on:click="move(1)">
                    <i class="fas fa-arrow-down"></i>
                </button>
                <span class="flex-1"></span>
                <button class="px-3 py-[0.2rem] text-[0.85rem]" v-on:click="act('suspend')">{{ $t("card.suspend") }}</button>
                <button class="primary px-3 py-[0.2rem] text-[0.85rem]" v-on:click="act('answer')">{{ $t("card.answer") }}</button>
            </template>
        </div>
    </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import { DateTime }         from "luxon"
import {
    DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal,
    DropdownMenuContent, DropdownMenuCheckboxItem
} from "reka-ui"
import type { API }         from "broadcast-common"
import {
    state, transition, annotate, retag, moveToSupport, reorder, type Message
} from "../app-store.js"

/*  the sentiment band boundaries of the pre-assessment chip  */
const sentimentRisk = -0.1
const sentimentSafe = 0.1

/*  a moderation card (SPEC-DP kanban-board): the message with its sender,
    time, likes, and sentiment pre-assessment, and the actions its state
    offers (SPEC-SM Message)  */
export default defineComponent({
    name: "AppCard",
    components: {
        DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal,
        DropdownMenuContent, DropdownMenuCheckboxItem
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
            annotation: this.message.presenterAnnotation ?? ""
        }
    },
    computed: {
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
            return this.actions && (this.message.state === "accepted" || this.message.state === "forwarded")
        },

        /*  whether the presenter hint may be changed (SPEC-AM moderator-forward)  */
        annotatable (): boolean {
            return this.taggable && this.message.type === "Question"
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

        /*  save the changed presenter hint  */
        saveAnnotation (): void {
            if (this.annotation !== (this.message.presenterAnnotation ?? ""))
                annotate(this.message, this.annotation).catch(() => {})
        }
    }
})
</script>

