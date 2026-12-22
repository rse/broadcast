<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex items-stretch p-4">
        <button type="button" class="flex flex-1 items-center justify-center min-w-0 py-3 border-none rounded-none text-p-paragraph text-center disabled:opacity-100 disabled:cursor-default not-first:-ml-4"
            v-for="(point, i) of points" v-bind:key="point.agendaPointId"
            v-bind:class="[ colorOf(i), shapeOf(i) ]"
            v-bind:disabled="!steering" v-bind:aria-current="i === active ? 'step' : undefined"
            v-tippy="point.text" v-on:click="$emit('activate', point.agendaPointId)">
            {{ i + 1 }}
        </button>
    </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import type { API }         from "broadcast-common"

/*  the progress of the agenda (Figma "progress_stepper"): one chevron
    segment (Figma "Direction") per agenda point, the passed ones grey,
    the active one dark, and the upcoming ones light blue, where the
    steering roles activate a point by a click (SPEC-UC steer-presenter-agenda)  */
export default defineComponent({
    name: "AppStepper",
    props: {
        points:   { type: Array as PropType<API.AgendaPoint[]>, required: true },
        activeId: { type: String as PropType<string | null>, default: null },
        steering: { type: Boolean, default: false }
    },
    emits: [ "activate" ],
    computed: {
        /*  the position of the active point  */
        active (): number {
            return this.points.findIndex((point) => point.agendaPointId === this.activeId)
        }
    },
    methods: {
        /*  the colors of a segment by its position against the active point  */
        colorOf (i: number): string {
            if (i === this.active)
                return "bg-controls-active text-text-inverted"
            return i < this.active ? "bg-primitiv-grey-2 text-text-secondary" : "bg-primitiv-blue-2 text-text-secondary"
        },

        /*  the chevron shape of a segment: a rounded start, a notched end, or both arrow sides  */
        shapeOf (i: number): string {
            const first = i === 0
            const last  = i === this.points.length - 1
            if (first && last)
                return "px-3 rounded-large"
            if (first)
                return "pl-3 pr-6 rounded-l-large [clip-path:polygon(0_0,calc(100%_-_23px)_0,100%_50%,calc(100%_-_23px)_100%,0_100%)]"
            if (last)
                return "pl-6 pr-3 rounded-r-large [clip-path:polygon(0_0,100%_0,100%_100%,0_100%,23px_50%)]"
            return "px-6 [clip-path:polygon(0_0,calc(100%_-_23px)_0,100%_50%,calc(100%_-_23px)_100%,0_100%,23px_50%)]"
        }
    }
})
</script>
