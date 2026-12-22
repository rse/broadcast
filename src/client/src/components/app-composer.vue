<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <form class="flex shrink-0 flex-col overflow-hidden border border-border-light rounded-small bg-bg-0" v-on:submit.prevent="submit">
        <!--  the sender, and the message a reply answers  -->
        <div class="flex items-center gap-1 px-3 py-2 text-body-minus-2 text-text-secondary">
            <span class="flex-1">{{ $t("message.you") }}<template v-if="moderator"> · <span class="font-bold text-brown-5">{{ $t("view.moderator") }}</span></template></span>
            <span class="flex items-center gap-1 min-w-0 text-controls-active" v-if="replyTo !== null">
                <span class="truncate">{{ $t("composer.replying", { name: replyTo.senderName }) }}</span>
                <button type="button" class="flex items-center p-1 border-none rounded-large bg-transparent text-icon-default hover:enabled:bg-controls-hover"
                    v-bind:aria-label="$t('common.cancel')" v-on:click="$emit('cancel-reply')">
                    <i class="fas fa-xmark text-(length:--spacing-icon-small)"></i>
                </button>
            </span>
        </div>
        <textarea class="px-3 py-1 border-none rounded-none bg-transparent text-body-0 text-text-primary placeholder:text-text-tertiary resize-none focus:outline-none"
            rows="2" v-model="text" v-bind:placeholder="$t(type === 'Question' ? 'composer.question' : 'composer.message')"
            v-bind:aria-label="$t(type === 'Question' ? 'composer.question' : 'composer.message')"
            v-bind:disabled="disabled" v-bind:maxlength="4000" v-on:keydown.enter.exact.prevent="submit"></textarea>
        <div class="flex flex-wrap items-center gap-2 px-3 py-2" v-if="shownTags.length > 0">
            <app-tag interactive small v-for="tag of shownTags" v-bind:key="tag.questionTagId"
                v-bind:active="selected.includes(tag.questionTagId)" v-on:toggle="toggleTag(tag.questionTagId)">
                {{ tag.text }}
            </app-tag>
        </div>

        <!--  the tag groups of a question (Figma "tag-filter"), the anonymous sending,
              the sender name of a moderator, the emojis, and the sending  -->
        <div class="flex flex-wrap items-center gap-2" v-bind:class="tabbed ? 'border-t border-border-light' : 'pl-3'">
            <button type="button" class="flex items-center p-4 border-0 border-b-3 border-transparent rounded-none bg-transparent text-body-0 hover:enabled:border-transparent hover:enabled:text-controls-active"
                v-for="group of tabbed ? groups : []" v-bind:key="group"
                v-bind:class="group === openGroup ? 'border-controls-active text-controls-active hover:enabled:border-controls-active' : 'text-text-secondary'"
                v-bind:aria-expanded="group === openGroup" v-bind:disabled="disabled"
                v-on:click="openGroup = group === openGroup ? null : group">
                {{ group === "" ? $t("composer.tags") : group }}
            </button>
            <label class="flex items-center gap-[0.35rem] text-body-minus-1 text-text-secondary" v-if="anonymous">
                <app-checkbox v-model="asAnonymous" /> {{ $t("composer.anonymous") }}
            </label>
            <input class="w-32 min-w-0 px-2 py-[0.2rem] text-body-minus-2" v-if="moderator" v-model="senderName" v-bind:aria-label="$t('composer.sender')" />
            <span class="flex-1"></span>
            <DropdownMenuRoot>
                <DropdownMenuTrigger class="flex items-center justify-center size-8 p-2 border-none rounded-none bg-transparent text-icon-default hover:enabled:bg-controls-hover"
                    v-bind:disabled="disabled" v-bind:aria-label="$t('composer.emoji')">
                    <i class="far fa-face-smile text-(length:--spacing-icon-small)"></i>
                </DropdownMenuTrigger>
                <DropdownMenuPortal>
                    <DropdownMenuContent class="menu grid grid-cols-[repeat(6,2rem)]" align="end">
                        <DropdownMenuItem class="menu-item justify-center p-1 text-[1.2rem]"
                            v-for="emoji of emojis" v-bind:key="emoji"
                            v-on:select="text += emoji">
                            {{ emoji }}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenuPortal>
            </DropdownMenuRoot>
            <span class="self-stretch w-px my-2 bg-border-light"></span>
            <button class="flex items-center justify-center size-8 p-2 border-none rounded-none bg-transparent text-icon-default hover:enabled:bg-controls-hover hover:enabled:text-controls-active" type="submit"
                v-bind:disabled="disabled || text.trim() === '' || busy"
                v-bind:aria-label="$t('composer.send')">
                <i class="fas fa-paper-plane text-(length:--spacing-icon-small)"></i>
            </button>
        </div>
    </form>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import {
    DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal,
    DropdownMenuContent, DropdownMenuItem
} from "reka-ui"
import type { API }         from "broadcast-common"
import { send, type Message } from "../app-store.js"
import AppTag               from "./app-tag.vue"
import AppCheckbox          from "./widgets/app-checkbox.vue"

/*  the emojis the composer offers as its only enrichment (SPEC-IC one-tap-contribution)  */
const emojis = [ "👍", "👏", "😀", "😂", "😍", "🤔", "😮", "😢", "🙏", "🎉", "❤️", "🔥" ]

/*  the inline composer (SPEC-DP composer): the text with emojis, the tags
    of a question, the anonymous sending the event allows, and the sender
    name a moderator may override (SPEC-DR moderator-accept)  */
export default defineComponent({
    name: "AppComposer",
    components: {
        DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal,
        DropdownMenuContent, DropdownMenuItem,
        AppTag, AppCheckbox
    },
    props: {
        type:      { type: String as PropType<API.MessageType>, required: true },
        replyTo:   { type: Object as PropType<Message | null>, default: null },
        tags:      { type: Array as PropType<API.QuestionTag[]>, default: () => [] },
        anonymous: { type: Boolean, default: false },
        moderator: { type: Boolean, default: false },
        disabled:  { type: Boolean, default: false }
    },
    emits: [ "cancel-reply", "sent" ],
    data () {
        return {
            emojis,
            text:        "",
            selected:    [] as string[],
            asAnonymous: false,
            senderName:  "Moderator",
            busy:        false,
            openGroup:   null as string | null
        }
    },
    computed: {
        /*  the tag groups  */
        groups (): string[] {
            return [ ...new Set(this.tags.map((tag) => tag.group)) ]
        },

        /*  whether the tags of a question are offered by their groups  */
        tabbed (): boolean {
            return this.type === "Question" && this.tags.length > 0
        },

        /*  the tags of the opened group, else the selected ones  */
        shownTags (): API.QuestionTag[] {
            if (!this.tabbed)
                return []
            return this.openGroup === null ?
                this.tags.filter((tag) => this.selected.includes(tag.questionTagId)) :
                this.tags.filter((tag) => tag.group === this.openGroup)
        }
    },
    methods: {
        /*  toggle a tag of the question  */
        toggleTag (questionTagId: string): void {
            const i = this.selected.indexOf(questionTagId)
            if (i === -1)
                this.selected.push(questionTagId)
            else
                this.selected.splice(i, 1)
        },

        /*  send the drafted message  */
        async submit (): Promise<void> {
            if (this.text.trim() === "" || this.busy)
                return
            this.busy = true
            const senderName = this.moderator ? this.senderName.trim() || "Moderator" :
                this.asAnonymous ? "Anonymous" : undefined
            const sent = await send(this.type, this.text, this.selected, this.replyTo?.messageId ?? null, senderName)
            this.busy = false
            if (sent) {
                this.text     = ""
                this.selected = []
                this.$emit("sent")
            }
        }
    }
})
</script>

