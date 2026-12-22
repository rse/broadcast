<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex flex-col gap-[0.35rem] px-3 py-[0.6rem] border rounded-[6px] select-text"
        v-bind:id="`message-${message.messageId}`"
        v-bind:class="[ classes.highlight ? 'border-acc' : classes.pending ? 'border-fg-1' : 'border-transparent', classes.pending ? 'bg-bg-1' : classes.rejected ? 'bg-reject-bg' : classes.moderator ? 'bg-mod-bg' : classes.own ? 'bg-own-bg' : 'bg-bg-2', { 'ml-12': classes.own, 'border-dashed': classes.pending } ]">
        <div class="flex items-center gap-2 text-[0.8rem] text-fg-2">
            <span class="font-[monospace]">{{ time }}</span>
            <span v-bind:class="{ 'font-bold text-mod-fg': classes.moderator }" v-tippy="message.senderEmail ?? undefined">
                {{ message.own ? $t("message.you") : message.senderName }}
            </span>
            <span v-if="message.state === 'pending'">{{ $t("message.pending") }}</span>
            <span class="font-bold text-reject-fg" v-if="message.state === 'rejected'">{{ $t("state.rejected") }}</span>
            <span class="flex-1"></span>
            <span class="font-bold" v-if="message.type === 'Question' && [ 'forwarded', 'answered', 'suspended' ].includes(message.state)"
                v-bind:class="{ 'text-acc-fg': message.state === 'forwarded' }">{{ $t(`state.${message.state}`) }}</span>
            <span class="font-bold" v-tippy="$t('message.original')">{{ message.originalLanguage.toUpperCase() }}</span>
            <button class="icon flex items-center gap-1" v-if="message.type !== 'Support'" v-bind:disabled="!canLike"
                v-bind:aria-label="$t('message.like')" v-on:click="toggleLike">
                <i v-bind:class="message.liked ? 'fas fa-thumbs-up' : 'far fa-thumbs-up'"></i>
                {{ message.likes }}
            </button>
            <button class="icon" v-if="canReply" v-tippy="$t('message.reply')" v-on:click="$emit('reply', message)">
                <i class="fas fa-reply"></i>
            </button>
            <DropdownMenuRoot v-if="editable">
                <DropdownMenuTrigger class="px-[0.4rem] py-[0.1rem] border-none bg-transparent text-fg-2" v-bind:aria-label="$t('message.actions')">
                    <i class="fas fa-ellipsis-vertical"></i>
                </DropdownMenuTrigger>
                <DropdownMenuPortal>
                    <DropdownMenuContent class="menu" align="end">
                        <DropdownMenuItem class="menu-item"
                            v-on:select="startEdit">
                            <i class="fas fa-pen"></i> {{ $t("message.edit") }}
                        </DropdownMenuItem>
                        <DropdownMenuItem class="menu-item"
                            v-on:select="deleteMessage">
                            <i class="fas fa-trash"></i> {{ $t("message.delete") }}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenuPortal>
            </DropdownMenuRoot>
        </div>

        <!--  the quoted original a reply answers, linking back to it  -->
        <button class="py-0 pr-0 pl-2 border-0 border-l-2 border-fg-1 rounded-none bg-transparent text-fg-2 text-[0.8rem] italic text-left truncate hover:enabled:border-acc"
            v-if="quoted !== undefined" v-on:click="$emit('jump', quoted.messageId)">
            {{ textOf(quoted) }}
        </button>

        <div class="text-fg-1 italic" v-if="message.edited === 'deleted'">{{ $t("message.deleted") }}</div>
        <form class="flex flex-col gap-[0.4rem]" v-else-if="editing" v-on:submit.prevent="saveEdit">
            <textarea rows="3" v-model="draft"></textarea>
            <div class="flex justify-end gap-2">
                <button type="button" v-on:click="editing = false">{{ $t("common.cancel") }}</button>
                <button class="primary" type="submit" v-bind:disabled="draft.trim() === ''">{{ $t("common.save") }}</button>
            </div>
        </form>
        <div class="text-fg-4 whitespace-pre-wrap wrap-anywhere" v-else>
            <span class="mr-[0.35rem] text-[0.75rem] font-bold text-fg-2" v-if="translated" v-tippy="original">
                {{ $t("message.translated", { lang: message.originalLanguage.toUpperCase() }) }}
            </span>
            {{ shown }}
            <span class="ml-[0.35rem] text-[0.75rem] text-fg-1" v-if="message.edited === 'significant'">
                {{ $t("message.edited") }}
            </span>
        </div>
        <div class="flex flex-wrap gap-[0.35rem]" v-if="tagTexts.length > 0">
            <span class="chip" v-for="tag of tagTexts" v-bind:key="tag">{{ tag }}</span>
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

/*  a message bubble (SPEC-DP message-stream): own messages right-aligned
    in blue, moderator messages tinted amber, pending ones outlined, deleted
    ones as a placeholder, and AI-translated texts marked as such
    (SPEC-IC privacy-identity)  */
export default defineComponent({
    name: "AppMessage",
    components: {
        DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal,
        DropdownMenuContent, DropdownMenuItem
    },
    props: {
        message:   { type: Object as PropType<Message>, required: true },
        quoted:    { type: Object as PropType<Message>, default: undefined },
        canLike:   { type: Boolean, default: false },
        canReply:  { type: Boolean, default: false },
        highlight: { type: Boolean, default: false }
    },
    emits: [ "reply", "jump" ],
    data () {
        return {
            s:       state,
            editing: false,
            draft:   ""
        }
    },
    computed: {
        /*  the styling of the provenance and state of the message, where a
            moderator message is recognized by its default sender name
            (SPEC-LC anonymous), as no authorship role is recorded, and an
            own rejected one is tinted (SPEC-AM attendee-track-own)  */
        classes (): Record<string, boolean> {
            return {
                own:       this.message.own === true,
                moderator: this.message.own !== true && this.message.senderName === "Moderator",
                pending:   this.message.state === "pending",
                rejected:  this.message.state === "rejected",
                highlight: this.highlight
            }
        },

        /*  the creation time  */
        time (): string {
            return DateTime.fromISO(this.message.timestamp).toFormat("HH:mm")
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

