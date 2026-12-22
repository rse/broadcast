<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex gap-6 box-border h-full p-4" v-if="s.event !== null">
        <section class="flex-[1.4] flex flex-col gap-3 min-w-0 overflow-y-auto text-[1.25rem]">
            <!--  the alert of the moderators (SPEC-UC present-confirm-alert)  -->
            <div class="flex items-center gap-4 p-4 rounded-[8px] bg-warn-bg text-warn-fg text-[1.4rem] font-bold"
                v-if="event !== null && event.presenterAlertState === 'raised'">
                <i class="fas fa-triangle-exclamation"></i>
                <span class="flex-1">{{ event.presenterAlert }}</span>
                <button class="primary" v-bind:disabled="event.state !== 'running'" v-on:click="acknowledge">
                    {{ $t("presenter.acknowledge") }}
                </button>
            </div>

            <!--  the ordered work basket of the forwarded questions (SPEC-UC present-answer)  -->
            <h2 class="mx-0 mt-2 mb-0 text-[1.4rem]">{{ $t("presenter.questions") }} <span class="text-fg-2">{{ forwarded.length }}</span></h2>
            <div class="text-fg-1" v-if="forwarded.length === 0">{{ $t("presenter.none") }}</div>
            <div class="flex flex-col gap-2 p-4 rounded-[8px] bg-bg-2"
                v-for="(message, i) of forwarded" v-bind:key="message.messageId"
                v-bind:class="i === 0 ? 'border-2 border-acc' : 'border border-line'">
                <div class="flex items-center gap-3 text-fg-2 text-[0.9rem]">
                    <span class="text-acc-fg font-bold">{{ i + 1 }}</span>
                    <span>{{ message.senderName }}</span>
                    <span><i class="far fa-thumbs-up"></i> {{ message.likes }}</span>
                    <span class="chip" v-for="tag of tagTexts(message)" v-bind:key="tag">{{ tag }}</span>
                </div>
                <div class="text-fg-5 whitespace-pre-wrap wrap-anywhere">
                    <span class="mr-2 text-fg-2 text-[0.85rem] font-bold" v-if="translated(message)" v-tippy="originalOf(message)">
                        {{ $t("message.translated", { lang: message.originalLanguage.toUpperCase() }) }}
                    </span>
                    {{ textOf(message) }}
                </div>
                <div class="text-mod-fg text-[1rem]" v-if="(message.presenterAnnotation ?? '') !== ''">
                    <i class="fas fa-comment-dots"></i> {{ message.presenterAnnotation }}
                </div>
                <div class="flex justify-end gap-2">
                    <button v-on:click="act(message, 'suspend')">{{ $t("card.suspend") }}</button>
                    <button class="primary" v-on:click="act(message, 'answer')">{{ $t("card.answer") }}</button>
                </div>
            </div>

            <template v-if="settled.length > 0">
                <h3 class="mx-0 mt-4 mb-0 text-fg-2 text-[1.1rem]">{{ $t("presenter.settled") }}</h3>
                <div class="text-fg-2 text-[0.95rem]" v-for="message of settled" v-bind:key="message.messageId">
                    <span class="mr-2 font-bold">{{ $t(`state.${message.state}`) }}</span>
                    {{ textOf(message) }}
                </div>
            </template>
        </section>
        <aside class="flex-1 min-w-80">
            <app-stage></app-stage>
        </aside>
    </div>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import type { API }         from "broadcast-common"
import { state, full, ordered, transition, updateEvent, type Message } from "../../app-store.js"
import AppStage             from "../app-stage.vue"

/*  the stage view of the presenter: the alert of the moderators, the
    forwarded questions in their order with the hints of the moderators,
    and the settled questions, all in large type  */
export default defineComponent({
    name: "AppPresenter",
    components: { AppStage },
    data () {
        return {
            s: state
        }
    },
    computed: {
        /*  the full event the presenter reads  */
        event (): API.Event | null {
            return full(this.s.event) ? this.s.event : null
        },

        /*  the forwarded questions in the order of the moderators  */
        forwarded (): Message[] {
            return ordered(this.s.messages.filter((m) => m.type === "Question" && m.state === "forwarded"))
        },

        /*  the answered and suspended questions, the latest first  */
        settled (): Message[] {
            return this.s.messages
                .filter((m) => m.type === "Question" && (m.state === "answered" || m.state === "suspended"))
                .toSorted((a, b) => (b.timestampAnswered ?? b.timestamp).localeCompare(a.timestampAnswered ?? a.timestamp))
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

        /*  the texts of the question tags  */
        tagTexts (message: Message): string[] {
            return message.questionTags
                .map((id) => this.s.tags.find((tag) => tag.questionTagId === id)?.text)
                .filter((text): text is string => text !== undefined)
        },

        /*  mark a question answered or suspended  */
        act (message: Message, operation: API.MessageTransition): void {
            transition(message, operation).catch(() => {})
        },

        /*  acknowledge the alert, taking it off the stage view  */
        acknowledge (): void {
            updateEvent({ presenterAlertState: "unraised" }).catch(() => {})
        }
    }
})
</script>

