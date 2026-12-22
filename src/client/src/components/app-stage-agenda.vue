<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex flex-col justify-center min-w-0 min-h-[65px]">
        <div class="flex items-center gap-3 px-3" v-for="point of nearby" v-bind:key="point.agendaPointId"
            v-bind:class="colorOf(point)">
            <span class="shrink-0 text-body-minus-1">{{ points.indexOf(point) + 1 }} / {{ points.length }}:</span>
            <span class="flex-1 min-w-0" v-bind:class="point.agendaPointId === activeId ? 'text-body-0 font-bold' : 'text-body-minus-1'">{{ point.text }}</span>
        </div>
    </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import type { API }         from "broadcast-common"

/*  the agenda of the stage around the active point (Figma "agenda" and
    "agenda_item"): the previous point, the active one emphasized, and the
    next one  */
export default defineComponent({
    name: "AppStageAgenda",
    props: {
        points:   { type: Array as PropType<API.AgendaPoint[]>, required: true },
        activeId: { type: String as PropType<string | null>, default: null }
    },
    computed: {
        /*  the position of the active point  */
        active (): number {
            return this.points.findIndex((point) => point.agendaPointId === this.activeId)
        },

        /*  the agenda points around the active one  */
        nearby (): API.AgendaPoint[] {
            const index = Math.max(0, this.active)
            return this.points.slice(Math.max(0, index - 1), index + 2)
        }
    },
    methods: {
        /*  the color of a point by its position against the active one  */
        colorOf (point: API.AgendaPoint): string {
            const i = this.points.indexOf(point)
            if (i === this.active)
                return "text-controls-active"
            return i < this.active ? "text-primitiv-blue-6" : "text-primitiv-blue-3"
        }
    }
})
</script>
