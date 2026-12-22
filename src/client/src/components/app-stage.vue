<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <section class="flex flex-col rounded-large bg-primitiv-blue-0" v-if="s.event !== null">
        <!--  the title and the times of the event  -->
        <div class="flex items-start gap-6 px-4 py-6">
            <span class="flex-1 min-w-0 text-body-0 font-bold text-lumo-header-text-color">{{ s.event.title }}</span>
            <div class="flex shrink-0 items-center gap-6 text-body-minus-1 text-text-secondary">
                <span class="px-2 py-1">{{ $t("stage.begin") }} {{ formatTime(s.event.begin) }}</span>
                <span class="px-2 py-1">{{ $t("stage.end") }} {{ formatTime(s.event.end) }}</span>
            </div>
        </div>

        <!--  the 16:9 frame of the played resource, cross-faded on a switch (SPEC-VD imagery,
              motion), with the progress of the agenda below (SPEC-UC steer-presenter-agenda)  -->
        <div class="flex flex-col rounded-large bg-primitiv-blue-1">
            <div class="relative aspect-video overflow-hidden rounded-large bg-black">
                <transition
                    enter-active-class="transition-opacity duration-180 ease-[ease]"
                    leave-active-class="transition-opacity duration-180 ease-[ease]"
                    enter-from-class="opacity-0"
                    leave-to-class="opacity-0"
                    mode="out-in">
                    <iframe class="w-full h-full border-none"
                        v-if="url !== null" v-bind:key="url" v-bind:src="url" v-bind:title="s.event.title"
                        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                        allowfullscreen></iframe>
                    <div class="flex flex-col items-center justify-center gap-2 h-full text-[#a0a0a0]" v-else>
                        <i class="fas fa-video-slash text-[2rem]"></i>
                        {{ $t("stage.nostream") }}
                    </div>
                </transition>
                <span class="absolute top-3 left-3 px-[0.6rem] py-[0.15rem] rounded-full bg-[rgb(0_0_0/55%)] text-white text-[0.8rem]"
                    v-if="channel !== undefined">{{ channel.name }}</span>
            </div>
            <app-stepper v-if="!compact && agenda.length > 0"
                v-bind:points="agenda" v-bind:active-id="s.event.activeAgendaPointId" v-bind:steering="steering"
                v-on:activate="activate"></app-stepper>
        </div>

        <!--  the agenda around its active point, and the selection of the channel (Figma "Track-switcher")  -->
        <div class="flex items-start gap-4 px-4 py-6" v-if="!compact && (agenda.length > 0 || s.channels.length > 1)">
            <app-stage-agenda class="flex-1" v-bind:points="agenda" v-bind:active-id="s.event.activeAgendaPointId"></app-stage-agenda>
            <div class="flex shrink-0 items-start" v-if="s.channels.length > 1">
                <div class="flex flex-col items-center gap-4" v-for="(c, i) of s.channels" v-bind:key="c.channelId">
                    <button type="button" class="px-3 py-2 border border-primitiv-blue-2 text-body-0 hover:enabled:border-primitiv-blue-2 hover:enabled:bg-primitiv-blue-1"
                        v-bind:class="[
                            i === 0 ? 'rounded-l-large rounded-r-none' : 'border-l-0 rounded-none',
                            i === s.channels.length - 1 ? 'rounded-r-large' : '',
                            selected(c) ? 'bg-primitiv-blue-1 text-text-inverted font-bold' : 'bg-transparent text-primitiv-blue-5'
                        ]"
                        v-bind:aria-pressed="selected(c)" v-on:click="select(c.channelId)">
                        {{ c.name }}
                    </button>
                    <span class="flex items-center gap-2 px-2 py-1 text-body-minus-1 text-primitiv-blue-5" v-if="viewers !== null">
                        <i class="far fa-eye text-(length:--spacing-icon-small)"></i>
                        {{ viewers[c.channelId] ?? 0 }}
                    </span>
                </div>
            </div>
        </div>
    </section>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { DateTime }         from "luxon"
import type { API }         from "broadcast-common"
import {
    state, role, watchedChannel, playedResource, selectChannel, updateEvent
} from "../app-store.js"
import AppStepper           from "./app-stepper.vue"
import AppStageAgenda       from "./app-stage-agenda.vue"

/*  the stage of an event (Figma "Stream Content"): the stream of the
    played resource, the progress and the agenda, and the selection of
    the channel (SPEC-DP video-sidebar)  */
export default defineComponent({
    name: "AppStage",
    components: { AppStepper, AppStageAgenda },
    props: {
        compact: { type: Boolean, default: false }
    },
    data () {
        return {
            s: state
        }
    },
    computed: {
        /*  the watched channel  */
        channel (): API.Channel | undefined {
            return watchedChannel()
        },

        /*  the playable URL of the played resource  */
        url (): string | null {
            return playedResource()?.url ?? null
        },

        /*  the agenda in its order  */
        agenda (): API.AgendaPoint[] {
            return this.s.agenda.toSorted((a, b) => a.orderPosition - b.orderPosition)
        },

        /*  whether the session advances the agenda (SPEC-AM moderator-steer-presenter)  */
        steering (): boolean {
            return [ "moderator", "manager", "administrator" ].includes(role())
        },

        /*  the viewers per channel of the latest snapshot, known to the managers only  */
        viewers (): Record<string, number> | null {
            const statistics = this.s.statistics
            if (statistics === null)
                return null
            const result: Record<string, number> = {}
            for (const statistic of statistics.channels)
                result[statistic.channelId] = statistic.numberOfViewers
            return result
        }
    },
    methods: {
        /*  format a timestamp as a time of day  */
        formatTime (iso: string): string {
            return DateTime.fromISO(iso).setLocale(this.s.language).toLocaleString(DateTime.TIME_SIMPLE)
        },

        /*  whether a channel is the watched one  */
        selected (c: API.Channel): boolean {
            return this.channel !== undefined && c.channelId === this.channel.channelId
        },

        /*  watch another channel  */
        select (channelId: string): void {
            selectChannel(channelId)
        },

        /*  advance the agenda to a point  */
        activate (agendaPointId: string): void {
            updateEvent({ activeAgendaPointId: agendaPointId }).catch(() => {})
        }
    }
})
</script>

