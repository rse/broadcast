<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <section class="flex flex-col gap-3 p-4 rounded-[12px] bg-stage-bg" v-if="s.event !== null">
        <div class="flex items-baseline gap-8">
            <span class="flex-1 text-fg-5 text-[1.1rem] font-bold">{{ s.event.title }}</span>
            <span class="text-fg-2 text-[0.9rem]">{{ $t("stage.begin") }} {{ formatTime(s.event.begin) }}</span>
            <span class="text-fg-2 text-[0.9rem]">{{ $t("stage.end") }} {{ formatTime(s.event.end) }}</span>
        </div>

        <!--  the 16:9 frame of the played resource, cross-faded on a switch (SPEC-VD imagery, motion)  -->
        <div class="relative aspect-video overflow-hidden rounded-[12px] bg-black">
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

        <!--  the agenda with its active point (SPEC-UC steer-presenter-agenda)  -->
        <div class="flex gap-[0.15rem]" v-if="!compact && s.agenda.length > 0">
            <button class="flex-1 p-2 border-none rounded-none [clip-path:polygon(0_0,calc(100%_-_1rem)_0,100%_50%,calc(100%_-_1rem)_100%,0_100%,1rem_50%)] first:[clip-path:polygon(0_0,calc(100%_-_1rem)_0,100%_50%,calc(100%_-_1rem)_100%,0_100%)] disabled:opacity-100 disabled:cursor-default"
                v-for="(point, i) of s.agenda" v-bind:key="point.agendaPointId"
                v-bind:class="point.agendaPointId === s.event.activeAgendaPointId ? 'bg-acc-dark text-white' : (i < activeIndex ? 'bg-bg-3 text-fg-3' : 'bg-acc-bg text-fg-3')"
                v-bind:disabled="!steering" v-tippy="point.text" v-on:click="activate(point.agendaPointId)">
                {{ i + 1 }}
            </button>
        </div>
        <div class="flex flex-wrap justify-between gap-4" v-if="!compact">
            <div>
                <div v-for="point of nearby" v-bind:key="point.agendaPointId"
                    v-bind:class="point.agendaPointId === s.event.activeAgendaPointId ? 'text-fg-5 font-bold' : 'text-fg-2'">
                    <span class="mr-2">{{ s.agenda.indexOf(point) + 1 }} / {{ s.agenda.length }}:</span>
                    {{ point.text }}
                </div>
            </div>
            <div class="flex flex-col items-end gap-[0.4rem]" v-if="s.channels.length > 1">
                <div class="segmented">
                    <button v-for="c of s.channels" v-bind:key="c.channelId"
                        v-bind:class="{ active: channel !== undefined && c.channelId === channel.channelId }"
                        v-on:click="select(c.channelId)">
                        {{ c.name }}
                    </button>
                </div>
                <div class="flex gap-6 text-fg-2 text-[0.9rem]" v-if="viewers !== null">
                    <span v-for="c of s.channels" v-bind:key="c.channelId">
                        <i class="fas fa-eye"></i> {{ viewers[c.channelId] ?? 0 }}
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

/*  the stage of an event: the stream of the played resource, the agenda,
    and the selection of the channel (SPEC-DP video-sidebar)  */
export default defineComponent({
    name: "AppStage",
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

        /*  the position of the active agenda point  */
        activeIndex (): number {
            return this.s.agenda.findIndex((point) => point.agendaPointId === this.s.event?.activeAgendaPointId)
        },

        /*  the agenda points around the active one  */
        nearby (): API.AgendaPoint[] {
            const index = Math.max(0, this.activeIndex)
            return this.s.agenda.slice(Math.max(0, index - 1), index + 2)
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

