<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="grid grid-cols-[repeat(auto-fit,minmax(28rem,1fr))] gap-8">
        <!--  the ordered agenda with its corresponding tags (SPEC-UC configure-event-agenda)  -->
        <section class="flex flex-col gap-[0.6rem]">
            <h3 class="m-0 text-fg-5">{{ $t("agenda.title") }}</h3>
            <div class="text-fg-2" v-if="agenda.length === 0">{{ $t("agenda.none") }}</div>
            <div class="flex flex-col gap-[0.4rem] px-3 py-2 border border-line rounded-[6px]"
                v-for="(point, i) of agenda" v-bind:key="point.agendaPointId">
                <div class="flex items-center gap-2">
                    <span class="min-w-6 text-acc-fg font-bold">{{ i + 1 }}</span>
                    <input class="flex-1" v-bind:value="point.text" v-on:change="renamePoint(point, $event)" />
                    <button class="icon" v-bind:disabled="i === 0" v-bind:aria-label="$t('card.up')" v-on:click="move(i, -1)">
                        <i class="fas fa-arrow-up"></i>
                    </button>
                    <button class="icon" v-bind:disabled="i === agenda.length - 1" v-bind:aria-label="$t('card.down')"
                        v-on:click="move(i, 1)">
                        <i class="fas fa-arrow-down"></i>
                    </button>
                    <button class="danger" v-on:click="removePoint(point)">
                        {{ confirming === point.agendaPointId ? $t("common.confirm") : $t("common.delete") }}
                    </button>
                </div>
                <div class="flex flex-wrap gap-[0.35rem] pl-8" v-if="s.tags.length > 0">
                    <button class="pill" v-for="tag of s.tags" v-bind:key="tag.questionTagId"
                        v-bind:class="{ active: point.correspondingTags.includes(tag.questionTagId) }"
                        v-on:click="togglePointTag(point, tag.questionTagId)">
                        {{ tag.text }}
                    </button>
                </div>
            </div>
            <form class="flex gap-2" v-on:submit.prevent="addPoint">
                <input class="flex-1" v-model="newPoint" v-bind:placeholder="$t('agenda.text')" />
                <button type="submit" v-bind:disabled="newPoint.trim() === ''">{{ $t("common.add") }}</button>
            </form>
        </section>

        <!--  the tag vocabulary of the questions (SPEC-UC configure-event-tags)  -->
        <section class="flex flex-col gap-[0.6rem]">
            <h3 class="m-0 text-fg-5">{{ $t("tags.title") }}</h3>
            <div class="text-fg-2" v-if="s.tags.length === 0">{{ $t("tags.none") }}</div>
            <div class="flex items-center gap-2" v-for="tag of s.tags" v-bind:key="tag.questionTagId">
                <input class="flex-1" v-bind:value="tag.text" v-bind:aria-label="$t('tags.text')"
                    v-on:change="updateTag(tag, 'text', $event)" />
                <input class="w-32" v-bind:value="tag.group" v-bind:placeholder="$t('tags.group')"
                    v-bind:aria-label="$t('tags.group')" v-on:change="updateTag(tag, 'group', $event)" />
                <label class="flex items-center gap-[0.35rem] text-[0.85rem] whitespace-nowrap">
                    <app-checkbox v-bind:model-value="tag.moderatorOnly" v-on:update:model-value="restrictTag(tag, $event)" />
                    {{ $t("tags.moderatorOnly") }}
                </label>
                <button class="danger" v-on:click="removeTag(tag)">
                    {{ confirming === tag.questionTagId ? $t("common.confirm") : $t("common.delete") }}
                </button>
            </div>
            <form class="flex items-center gap-2" v-on:submit.prevent="addTag">
                <input class="flex-1" v-model="newTag.text" v-bind:placeholder="$t('tags.text')" />
                <input class="flex-1 w-32" v-model="newTag.group" v-bind:placeholder="$t('tags.group')" />
                <label class="flex items-center gap-[0.35rem] text-[0.85rem] whitespace-nowrap">
                    <app-checkbox v-model="newTag.moderatorOnly" /> {{ $t("tags.moderatorOnly") }}
                </label>
                <button type="submit" v-bind:disabled="newTag.text.trim() === ''">{{ $t("common.add") }}</button>
            </form>
        </section>
    </div>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import type { API }         from "broadcast-common"
import { state, config }    from "../app-store.js"
import AppCheckbox          from "./widgets/app-checkbox.vue"

/*  the agenda of the event with the tags corresponding to its points, and
    the tag vocabulary of its questions, including the ones reserved for
    the moderators  */
export default defineComponent({
    name: "AppAgenda",
    components: { AppCheckbox },
    data () {
        return {
            s:          state,
            newPoint:   "",
            newTag:     { text: "", group: "", moderatorOnly: false },
            confirming: null as string | null
        }
    },
    computed: {
        /*  the agenda in its order  */
        agenda (): API.AgendaPoint[] {
            return this.s.agenda.toSorted((a, b) => a.orderPosition - b.orderPosition)
        }
    },
    methods: {
        /*  perform an irreversible action after a second click  */
        confirm (id: string): boolean {
            if (this.confirming === id) {
                this.confirming = null
                return true
            }
            this.confirming = id
            setTimeout(() => {
                if (this.confirming === id)
                    this.confirming = null
            }, 4000)
            return false
        },

        /*  add an agenda point at the end  */
        async addPoint (): Promise<void> {
            const orderPosition = this.agenda.reduce((max, point) => Math.max(max, point.orderPosition), 0) + 1
            if (await config.createAgenda({ eventId: this.s.route.eventId!, text: this.newPoint.trim(), orderPosition }))
                this.newPoint = ""
        },

        /*  rename an agenda point  */
        renamePoint (point: API.AgendaPoint, event: Event): void {
            const text = (event.target as HTMLInputElement).value.trim()
            if (text !== "")
                config.updateAgenda({ ...point, text }).catch(() => {})
        },

        /*  swap an agenda point with its neighbor, which the server performs
            on moving it onto the position of the neighbor, as a position is
            unique per event (SPEC-DM AgendaPoint.orderPosition)  */
        async move (index: number, delta: -1 | 1): Promise<void> {
            const a = this.agenda[index]
            const b = this.agenda[index + delta]
            await config.updateAgenda({ ...a, orderPosition: b.orderPosition })
        },

        /*  add or remove a corresponding tag of an agenda point  */
        togglePointTag (point: API.AgendaPoint, questionTagId: string): void {
            const correspondingTags = point.correspondingTags.includes(questionTagId) ?
                point.correspondingTags.filter((id) => id !== questionTagId) :
                [ ...point.correspondingTags, questionTagId ]
            config.updateAgenda({ ...point, correspondingTags }).catch(() => {})
        },

        /*  delete an agenda point  */
        removePoint (point: API.AgendaPoint): void {
            if (this.confirm(point.agendaPointId))
                config.deleteAgenda(point).catch(() => {})
        },

        /*  add a tag  */
        async addTag (): Promise<void> {
            const draft = { eventId: this.s.route.eventId!, ...this.newTag, text: this.newTag.text.trim(), group: this.newTag.group.trim() }
            if (await config.createTag(draft))
                this.newTag = { text: "", group: "", moderatorOnly: false }
        },

        /*  change an attribute of a tag  */
        updateTag (tag: API.QuestionTag, key: "text" | "group", event: Event): void {
            const value = (event.target as HTMLInputElement).value.trim()
            if (key !== "text" || value !== "")
                config.updateTag({ ...tag, [key]: value }).catch(() => {})
        },

        /*  reserve a tag for the moderators, or release it again  */
        restrictTag (tag: API.QuestionTag, moderatorOnly: boolean): void {
            config.updateTag({ ...tag, moderatorOnly }).catch(() => {})
        },

        /*  delete a tag  */
        removeTag (tag: API.QuestionTag): void {
            if (this.confirm(tag.questionTagId))
                config.deleteTag(tag).catch(() => {})
        }
    }
})
</script>

