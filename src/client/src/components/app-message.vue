<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex shrink-0 flex-col" v-bind:id="`message-${message.messageId}`"
        v-bind:class="{ [ tint === '' ? 'ml-7' : 'ml-10' ]: classes.own }">
        <div class="flex flex-col overflow-hidden border rounded-small select-text" v-bind:class="frame">
            <!--  the header of the editing  -->
            <div class="flex items-center gap-2 h-8 pl-3 text-body-minus-2 text-text-secondary" v-if="editing">
                <i class="fas fa-pen text-(length:--spacing-icon-small)"></i>
                <span class="flex-1">{{ $t("message.editing") }}</span>
            </div>

            <!--  the header: time, sender or state, question state, original language, likes, reply, actions, and dismissal  -->
            <div class="flex items-center gap-2 h-8 pl-3 text-body-minus-2 text-text-secondary" v-else>
                <span class="shrink-0 font-[monospace]">{{ time }}</span>
                <span class="flex-1 min-w-0 truncate font-bold text-sentiment-bad" v-if="message.state === 'rejected'">{{ $t("state.rejected") }}</span>
                <span class="flex-1 min-w-0 truncate" v-else-if="message.state === 'pending'">{{ $t("message.pending") }}</span>
                <span class="flex-1 min-w-0 truncate" v-else v-bind:class="{ 'font-bold text-brown-5': classes.moderator }"
                    v-tippy="message.senderEmail ?? undefined">
                    {{ message.own ? $t("message.you") : message.senderName }}
                </span>
                <span class="shrink-0 font-bold" v-if="message.type === 'Question' && [ 'forwarded', 'answered', 'suspended' ].includes(message.state)"
                    v-bind:class="message.state === 'forwarded' ? 'text-primitiv-blue-4' : 'text-text-primary'">{{ $t(`state.${message.state}`) }}</span>
                <template v-if="!classes.own && !classes.pending && !classes.rejected">
                    <button type="button" class="flex shrink-0 items-center justify-center size-8 p-2 border-none rounded-none text-body-minus-2 font-bold text-text-primary hover:enabled:bg-controls-hover"
                        v-if="translated" v-bind:class="showOriginal ? 'bg-controls-hover' : 'bg-transparent'"
                        v-bind:aria-pressed="showOriginal" v-bind:aria-label="$t('message.original')" v-tippy="$t('message.original')"
                        v-on:click="showOriginal = !showOriginal">
                        {{ language }}
                    </button>
                    <span class="flex shrink-0 items-center justify-center size-8 font-bold text-text-primary" v-else
                        v-tippy="$t('message.original')">{{ language }}</span>
                </template>
                <button type="button" class="flex shrink-0 items-center gap-2 h-8 px-2 py-1 border-none rounded-none bg-transparent text-text-primary text-body-minus-2 hover:enabled:text-controls-active"
                    v-if="message.type !== 'Support' && !classes.pending && !classes.rejected" v-bind:disabled="!canLike"
                    v-bind:class="{ 'font-bold': message.liked }"
                    v-bind:aria-label="$t('message.like')" v-on:click="toggleLike">
                    <i class="text-(length:--spacing-icon-small)" v-bind:class="message.liked ? 'fas fa-thumbs-up' : 'far fa-thumbs-up'"></i>
                    {{ message.likes }}
                </button>
                <button type="button" class="flex shrink-0 items-center justify-center size-8 p-2 border-none rounded-none bg-transparent text-icon-default hover:enabled:bg-controls-hover"
                    v-if="canReply && !editable" v-bind:aria-label="$t('message.reply')" v-tippy="$t('message.reply')" v-on:click="$emit('reply', message)">
                    <i class="fas fa-reply text-(length:--spacing-icon-small)"></i>
                </button>
                <DropdownMenuRoot v-if="editable">
                    <DropdownMenuTrigger class="flex shrink-0 items-center justify-center size-8 p-2 border-none rounded-none bg-transparent text-icon-default hover:enabled:bg-controls-hover"
                        v-bind:aria-label="$t('message.actions')">
                        <i class="fas fa-ellipsis-vertical text-(length:--spacing-icon-small)"></i>
                    </DropdownMenuTrigger>
                    <DropdownMenuPortal>
                        <DropdownMenuContent class="z-50 flex flex-col w-47 overflow-hidden rounded-[4px] bg-bg-0 shadow-[0_2px_4px_rgb(0_0_0/20%)]" align="end">
                            <DropdownMenuItem class="px-3 py-2 border-b border-border-light text-body-0 text-text-secondary cursor-pointer outline-none data-highlighted:bg-primitiv-blue-0 data-highlighted:text-text-primary"
                                v-on:select="startEdit">
                                {{ $t("message.edit") }}
                            </DropdownMenuItem>
                            <DropdownMenuItem class="px-3 py-2 border-b border-border-light text-body-0 text-text-secondary cursor-pointer outline-none data-highlighted:bg-primitiv-blue-0 data-highlighted:text-text-primary"
                                v-if="canReply" v-on:select="$emit('reply', message)">
                                {{ $t("message.reply") }}
                            </DropdownMenuItem>
                            <DropdownMenuItem class="px-3 py-2 text-body-0 text-text-secondary cursor-pointer outline-none data-highlighted:bg-primitiv-blue-0 data-highlighted:text-text-primary"
                                v-on:select="deleteMessage">
                                {{ $t("message.delete") }}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenuPortal>
                </DropdownMenuRoot>
                <button type="button" class="flex shrink-0 items-center justify-center size-8 p-2 border-none rounded-none bg-transparent text-icon-default hover:enabled:bg-controls-hover"
                    v-if="dismissible && classes.rejected" v-bind:aria-label="$t('stream.dismiss')" v-tippy="$t('stream.dismiss')"
                    v-on:click="$emit('dismiss', message)">
                    <i class="fas fa-xmark text-(length:--spacing-icon-small)"></i>
                </button>
            </div>

            <!--  the quoted original a reply answers, linking back to it: boxed
                  in a conversation of the moderators, else as a marked excerpt  -->
            <div class="flex px-3 pt-3" v-if="quoted !== undefined && tint !== ''">
                <button type="button" class="flex flex-1 items-start gap-3 min-w-0 p-2 border-border-light rounded-small bg-bg-0 text-body-minus-1 text-text-secondary text-left"
                    v-on:click="$emit('jump', quoted.messageId)">
                    <i class="fas fa-quote-left shrink-0 text-(length:--spacing-icon-small) text-icon-default"></i>
                    <span class="flex-1 min-w-0 line-clamp-3">{{ textOf(quoted) }}</span>
                </button>
            </div>
            <div class="flex px-3 py-2" v-else-if="quoted !== undefined">
                <button type="button" class="flex flex-1 items-stretch gap-2 min-w-0 p-0 border-none rounded-small bg-transparent text-body-minus-2 italic text-text-secondary text-left hover:enabled:border-none hover:enabled:text-controls-active"
                    v-on:click="$emit('jump', quoted.messageId)">
                    <span class="shrink-0 w-[2px] bg-text-tertiary"></span>
                    <span class="flex-1 min-w-0 line-clamp-2">{{ textOf(quoted) }}</span>
                </button>
            </div>

            <div class="px-3 py-2 text-body-0 text-text-tertiary italic" v-if="message.edited === 'deleted'">{{ $t("message.deleted") }}</div>
            <form class="flex flex-col" v-else-if="editing" v-on:submit.prevent="saveEdit">
                <div class="flex p-3">
                    <label class="sr-only" v-bind:for="`edit-${message.messageId}`">{{ $t("message.editing") }}</label>
                    <textarea class="flex-1 min-w-0 p-2 border-primitiv-blue-3 rounded-small bg-transparent text-body-0 text-text-primary resize-none"
                        rows="3" v-bind:id="`edit-${message.messageId}`" v-model="draft"></textarea>
                </div>
                <div class="flex items-center justify-end gap-3 p-3">
                    <button type="button" class="pl-3 pr-[14px] py-2 border-border-light rounded-large bg-transparent text-control-0 text-text-secondary"
                        v-on:click="editing = false">
                        {{ $t("common.cancel") }}
                    </button>
                    <button type="submit" class="pl-3 pr-[14px] py-2 border-controls-active rounded-large bg-controls-active text-control-0 text-text-inverted hover:enabled:bg-primitiv-blue-6"
                        v-bind:disabled="draft.trim() === ''">
                        {{ $t("common.save") }}
                    </button>
                </div>
            </form>
            <div class="flex flex-col gap-1 px-3 py-2 bg-controls-hover text-body-0 text-text-primary whitespace-pre-wrap wrap-anywhere" v-else-if="showOriginal">
                <span><span class="text-body-minus-2 font-bold">{{ $t("message.source", { lang: language }) }}</span> {{ original }}</span>
            </div>
            <div class="px-3 py-2 text-body-0 text-text-primary whitespace-pre-wrap wrap-anywhere" v-else>
                <span class="mr-[0.35rem] text-body-minus-2 font-bold text-text-secondary" v-if="translated && tint !== ''" v-tippy="original">
                    {{ $t("message.translated", { lang: language }) }}
                </span>
                {{ shown }}
                <span class="ml-[0.35rem] text-body-minus-2 text-text-tertiary" v-if="message.edited === 'significant'">
                    {{ $t("message.edited") }}
                </span>
            </div>
            <app-tags class="p-2" v-if="!editing" v-bind:tags="tagTexts"
                v-bind:color="classes.own && !classes.pending && !classes.rejected ? 'darkblue' : 'grey'"></app-tags>
        </div>

        <!--  the mark of a message which arrived while the user read further up  -->
        <div class="relative flex justify-end -mt-3 px-3" v-if="fresh">
            <app-tag color="darkblue">{{ $t("stream.new") }}</app-tag>
        </div>
    </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import { DateTime }         from "luxon"
import {
    DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal,
    DropdownMenuContent, DropdownMenuItem
} from "reka-ui"
import { state, like, edit, remove, type Message } from "../app-store.js"
import AppTag               from "./app-tag.vue"
import AppTags              from "./app-tags.vue"

/*  a message bubble (SPEC-DP message-stream, Figma "chat_message",
    "chat-message_attendee-view", and "question_attendee-view"): own
    messages indented in blue, moderator messages tinted brown, questions
    framed, pending ones outlined, own rejected ones tinted red, deleted
    ones as a placeholder, newly arrived ones marked, and AI-translated
    texts switchable to their original (SPEC-IC privacy-identity), where a
    support conversation of the moderators may set the tint explicitly  */
export default defineComponent({
    name: "AppMessage",
    components: {
        DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal,
        DropdownMenuContent, DropdownMenuItem,
        AppTag, AppTags
    },
    props: {
        message:     { type: Object as PropType<Message>, required: true },
        quoted:      { type: Object as PropType<Message>, default: undefined },
        canLike:     { type: Boolean, default: false },
        canReply:    { type: Boolean, default: false },
        highlight:   { type: Boolean, default: false },
        fresh:       { type: Boolean, default: false },
        dismissible: { type: Boolean, default: false },
        tint:        { type: String as PropType<"" | "own" | "moderator" | "other">, default: "" }
    },
    emits: [ "reply", "jump", "dismiss" ],
    data () {
        return {
            s:            state,
            editing:      false,
            draft:        "",
            showOriginal: false
        }
    },
    computed: {
        /*  the provenance and state of the message, where a moderator
            message is recognized by its default sender name (SPEC-LC
            anonymous), as no authorship role is recorded, and an own
            rejected one is tinted (SPEC-AM attendee-track-own)  */
        classes (): Record<string, boolean> {
            const own       = this.tint === "" ? this.message.own === true : this.tint === "own"
            const moderator = this.tint === "" ?
                this.message.own !== true && this.message.senderName === "Moderator" : this.tint === "moderator"
            return {
                own,
                moderator,
                pending:  this.message.state === "pending",
                rejected: this.message.state === "rejected"
            }
        },

        /*  the frame and background of the bubble  */
        frame (): string {
            let border = ""
            if (this.highlight)
                border = "border-acc"
            else if (this.editing)
                border = "border-primitiv-blue-3"
            else if (this.fresh)
                border = "border-primitiv-blue-5 shadow-[0_0_8px_1px_rgb(0_0_0/15%)]"
            let shape: string
            if (this.classes.pending)
                shape = "border-dashed border-border-dark bg-bg-0"
            else if (this.classes.rejected)
                shape = "border-transparent bg-sentiment-bad-light"
            else if (this.editing)
                shape = "bg-bg-0"
            else if (this.classes.moderator)
                shape = `border-transparent ${this.tint === "moderator" ? "bg-brown-1" : "bg-brown-0"}`
            else if (this.classes.own)
                shape = "border-transparent bg-primitiv-blue-0"
            else if (this.message.type === "Question")
                shape = "border-primitiv-grey-2 bg-primitiv-grey-0"
            else
                shape = "border-transparent bg-chat-default"
            return `${shape} ${border}`
        },

        /*  the creation time  */
        time (): string {
            return DateTime.fromISO(this.message.timestamp).toFormat("HH:mm")
        },

        /*  the original language, as shown in the header  */
        language (): string {
            const lang = this.message.originalLanguage
            return lang.charAt(0).toUpperCase() + lang.slice(1)
        },

        /*  the text in the language of the user, else the original one  */
        shown (): string {
            return this.textOf(this.message)
        },

        /*  the original text  */
        original (): string {
            return this.message.texts.find((t) => t.language === this.message.originalLanguage)?.text ?? ""
        },

        /*  whether the shown text is an AI translation  */
        translated (): boolean {
            return this.message.originalLanguage !== this.s.language
                && this.message.texts.some((t) => t.language === this.s.language)
        },

        /*  the texts of the question tags  */
        tagTexts (): string[] {
            return this.message.questionTags
                .map((id) => this.s.tags.find((tag) => tag.questionTagId === id)?.text)
                .filter((text): text is string => text !== undefined)
        },

        /*  whether the sender may still correct the message (SPEC-DR forward-lock)  */
        editable (): boolean {
            return this.message.own === true && this.message.edited !== "deleted"
                && (this.message.state === "pending" || this.message.state === "accepted")
        }
    },
    methods: {
        /*  the text of a message in the language of the user, else the original one  */
        textOf (message: Message): string {
            return (message.texts.find((t) => t.language === this.s.language) ??
                message.texts.find((t) => t.language === message.originalLanguage))?.text ?? ""
        },

        /*  like or unlike the message  */
        toggleLike (): void {
            like(this.message, this.message.liked !== true).catch(() => {})
        },

        /*  start editing the original text  */
        startEdit (): void {
            this.draft   = this.original
            this.editing = true
        },

        /*  save the edited text  */
        async saveEdit (): Promise<void> {
            await edit(this.message, this.draft.trim())
            this.editing = false
        },

        /*  delete the message  */
        deleteMessage (): void {
            remove(this.message).catch(() => {})
        }
    }
})
</script>
