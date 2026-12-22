<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <form class="flex flex-col gap-[0.35rem] px-3 py-2 border border-line rounded-[6px] bg-bg-1" v-on:submit.prevent="submit">
        <div class="flex justify-between">
            <span class="label">{{ $t("message.you") }}<template v-if="moderator"> · {{ $t("view.moderator") }}</template></span>
            <span class="text-[0.8rem] text-acc-fg" v-if="replyTo !== null">
                {{ $t("composer.replying", { name: replyTo.senderName }) }}
                <button type="button" class="icon" v-bind:aria-label="$t('common.cancel')" v-on:click="$emit('cancel-reply')">
                    <i class="fas fa-xmark"></i>
                </button>
            </span>
        </div>
        <textarea class="px-0 py-1 border-none resize-none focus:outline-none"
            rows="2" v-model="text" v-bind:placeholder="$t(type === 'Question' ? 'composer.question' : 'composer.message')"
            v-bind:disabled="disabled" v-bind:maxlength="4000" v-on:keydown.enter.exact.prevent="submit"></textarea>
        <div class="flex flex-wrap items-center gap-[0.35rem]" v-if="type === 'Question' && tags.length > 0">
            <template v-for="group of groups" v-bind:key="group">
                <span class="label" v-if="group !== ''">{{ group }}:</span>
                <button type="button" class="pill" v-for="tag of tags.filter((t) => t.group === group)"
                    v-bind:key="tag.questionTagId" v-bind:class="{ active: selected.includes(tag.questionTagId) }"
                    v-on:click="toggleTag(tag.questionTagId)">
                    {{ tag.text }}
                </button>
            </template>
        </div>
        <div class="flex items-center gap-2">
            <label class="flex items-center gap-[0.35rem] text-[0.85rem]" v-if="anonymous">
                <app-checkbox v-model="asAnonymous" /> {{ $t("composer.anonymous") }}
            </label>
            <input class="w-40 px-2 py-[0.2rem] text-[0.85rem]" v-if="moderator" v-model="senderName" v-bind:aria-label="$t('composer.sender')" />
            <span class="flex-1"></span>
            <DropdownMenuRoot>
                <DropdownMenuTrigger class="px-[0.4rem] py-[0.2rem] border-none bg-transparent text-fg-2"
                    v-bind:disabled="disabled" v-bind:aria-label="$t('composer.emoji')">
                    <i class="far fa-face-smile"></i>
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
            <button class="icon" type="submit" v-bind:disabled="disabled || text.trim() === '' || busy"
                v-bind:aria-label="$t('composer.send')">
                <i class="fas fa-paper-plane"></i>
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
        AppCheckbox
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
            busy:        false
        }
    },
    computed: {
        /*  the tag groups  */
        groups (): string[] {
            return [ ...new Set(this.tags.map((tag) => tag.group)) ]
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

