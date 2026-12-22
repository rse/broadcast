<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex flex-col gap-6 [--series-1:#257de0] [--series-2:#f47230] dark:[--series-1:#338ced] dark:[--series-2:#e76624]">
        <div class="flex items-center gap-2">
            <span class="text-fg-2 text-[0.85rem]" v-if="latest !== undefined">{{ $t("stats.taken", { time: formatTime(latest.timestamp) }) }}</span>
            <span class="flex-1"></span>
            <button v-on:click="refresh"><i class="fas fa-rotate"></i> {{ $t("stats.refresh") }}</button>
        </div>
        <div class="text-fg-2" v-if="latest === undefined">{{ $t("stats.none") }}</div>
        <template v-else>
            <!--  the headline figures of the latest snapshot  -->
            <div class="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3">
                <div class="flex flex-col px-4 py-3 border border-line rounded-[6px]" v-for="tile of tiles" v-bind:key="tile.key">
                    <span class="text-fg-5 text-[1.6rem] font-bold">{{ tile.value }}</span>
                    <span class="text-fg-2 text-[0.8rem]">{{ $t(`stats.${tile.key}`) }}</span>
                </div>
            </div>

            <!--  the attendee curve over time (SPEC-DP stats-dashboard)  -->
            <section>
                <h3 class="mb-2 text-fg-5 text-[1rem]">{{ $t("stats.curve") }}</h3>
                <div class="flex gap-5 mb-1 text-fg-3 text-[0.85rem]">
                    <span v-for="line of lines" v-bind:key="line.key">
                        <span class="inline-block w-3 h-[0.2rem] mr-1 rounded-[2px] align-middle"
                            v-bind:class="line.key === 'sessions' ? 'bg-(--series-1)' : 'bg-(--series-2)'"></span> {{ $t(`stats.${line.key}`) }}
                    </span>
                </div>
                <div class="relative">
                    <svg class="block w-full h-auto"
                        v-bind:viewBox="`0 0 ${width} ${height}`" role="img" v-bind:aria-label="$t('stats.curve')"
                        v-on:mousemove="hover" v-on:mouseleave="hovered = null">
                        <g>
                            <g v-for="tick of yTicks" v-bind:key="tick">
                                <line class="stroke-line stroke-1"
                                    v-bind:x1="pad.left" v-bind:x2="width - pad.right" v-bind:y1="y(tick)" v-bind:y2="y(tick)"></line>
                                <text class="fill-fg-2 text-[11px]"
                                    v-bind:x="pad.left - 8" v-bind:y="y(tick) + 4" text-anchor="end">{{ tick }}</text>
                            </g>
                            <text class="fill-fg-2 text-[11px]"
                                v-for="(point, i) of xTicks" v-bind:key="i" v-bind:x="x(point)" v-bind:y="height - 6"
                                v-bind:text-anchor="i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'">
                                {{ formatTime(series[point].timestamp) }}
                            </text>
                        </g>
                        <path class="fill-none stroke-2 [stroke-linejoin:round] [stroke-linecap:round]"
                            v-for="line of lines" v-bind:key="line.key"
                            v-bind:class="line.key === 'sessions' ? 'stroke-(--series-1)' : 'stroke-(--series-2)'"
                            v-bind:d="pathOf(line.key)"></path>
                        <g v-if="hovered !== null">
                            <line class="stroke-fg-1 stroke-1"
                                v-bind:x1="x(hovered)" v-bind:x2="x(hovered)" v-bind:y1="pad.top" v-bind:y2="height - pad.bottom"></line>
                            <circle class="stroke-bg-1 stroke-2"
                                v-for="line of lines" v-bind:key="line.key"
                                v-bind:class="line.key === 'sessions' ? 'fill-(--series-1)' : 'fill-(--series-2)'"
                                v-bind:cx="x(hovered)" v-bind:cy="y(series[hovered][line.field])" r="4"></circle>
                        </g>
                    </svg>
                    <div class="absolute top-0 z-5 px-[0.6rem] py-[0.4rem] border border-line rounded-[6px] bg-bg-2 text-fg-4 text-[0.8rem] whitespace-nowrap pointer-events-none -translate-x-1/2"
                        v-if="hovered !== null"
                        v-bind:style="{ left: `${(x(hovered) / width) * 100}%` }">
                        <div class="text-fg-2">{{ formatTime(series[hovered].timestamp) }}</div>
                        <div v-for="line of lines" v-bind:key="line.key">
                            <span class="inline-block w-3 h-[0.2rem] mr-1 rounded-[2px] align-middle"
                                v-bind:class="line.key === 'sessions' ? 'bg-(--series-1)' : 'bg-(--series-2)'"></span>
                            {{ $t(`stats.${line.key}`) }}: <b>{{ series[hovered][line.field] }}</b>
                        </div>
                    </div>
                </div>
                <details class="mt-2 text-[0.85rem]">
                    <summary class="text-acc-fg cursor-pointer">{{ $t("stats.table") }}</summary>
                    <table class="mt-2 border-collapse">
                        <thead>
                            <tr>
                                <th class="px-3 py-[0.2rem] border-b border-line text-right">{{ $t("stats.time") }}</th>
                                <th class="px-3 py-[0.2rem] border-b border-line text-right"
                                    v-for="line of lines" v-bind:key="line.key">
                                    {{ $t(`stats.${line.key}`) }}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="snapshot of series" v-bind:key="snapshot.eventStatisticId">
                                <td class="px-3 py-[0.2rem] border-b border-line text-right">{{ formatTime(snapshot.timestamp) }}</td>
                                <td class="px-3 py-[0.2rem] border-b border-line text-right"
                                    v-for="line of lines" v-bind:key="line.key">
                                    {{ snapshot[line.field] }}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </details>
            </section>

            <!--  the distributions of the viewers as ranked bars  -->
            <div class="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-6">
                <section v-for="d of distributions" v-bind:key="d.key">
                    <h3 class="mb-2 text-fg-5 text-[1rem]">{{ $t(`stats.${d.key}`) }}</h3>
                    <div class="text-fg-2" v-if="d.rows.length === 0">{{ $t("stats.none") }}</div>
                    <div class="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-2 py-[0.2rem] text-[0.85rem]"
                        v-for="row of d.rows" v-bind:key="row.name"
                        v-tippy="`${row.name}: ${row.count} (${row.share}%)`">
                        <span class="text-fg-3 truncate">{{ row.name }}</span>
                        <span class="h-[0.6rem]"><span class="block h-full min-w-[2px] rounded-r-[4px] bg-(--series-1)"
                            v-bind:style="{ width: `${row.share}%` }"></span></span>
                        <span class="text-fg-4 text-right">{{ row.count }}</span>
                    </div>
                </section>
            </div>
        </template>
    </div>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { DateTime }         from "luxon"
import type { API }         from "broadcast-common"
import { state, loadStatistics } from "../app-store.js"

/*  the series of the attendee curve: the open sessions and the active connections  */
type Field = "numberOfSessionTokens" | "numberOfConnections"
const lines: { key: string, field: Field }[] = [
    { key: "sessions",    field: "numberOfSessionTokens" },
    { key: "connections", field: "numberOfConnections" }
]

/*  the geometry of the plot  */
const width  = 800
const height = 240
const pad    = { top: 12, right: 12, bottom: 24, left: 48 }

/*  a distribution row  */
type Row = { name: string, count: number, share: number }

/*  count the occurrences of the names, ranked by count  */
const rank = (names: string[]): Row[] => {
    const counts = new Map<string, number>()
    for (const name of names)
        counts.set(name, (counts.get(name) ?? 0) + 1)
    const total = names.length
    return [ ...counts.entries() ]
        .map(([ name, count ]) => ({ name, count, share: total > 0 ? Math.round((count / total) * 100) : 0 }))
        .toSorted((a, b) => b.count - a.count)
}

/*  the statistics of the event (SPEC-DP stats-dashboard, SPEC-FR
    user-stats): the headline figures, the attendee curve with its table
    view, and the distributions of the viewers by channel, browser,
    device, and viewport  */
export default defineComponent({
    name: "AppStatistics",
    data () {
        return {
            s:       state,
            lines,
            width,
            height,
            pad,
            hovered: null as number | null
        }
    },
    computed: {
        /*  the event snapshots in their order  */
        series (): API.EventStatistic[] {
            return (this.s.statistics?.event ?? []).toSorted((a, b) => a.timestamp.localeCompare(b.timestamp))
        },

        /*  the latest event snapshot  */
        latest (): API.EventStatistic | undefined {
            return this.series.at(-1)
        },

        /*  the headline figures  */
        tiles (): { key: string, value: number }[] {
            const l = this.latest!
            return [
                { key: "sessions",    value: l.numberOfSessionTokens },
                { key: "connections", value: l.numberOfConnections },
                { key: "issued",      value: l.numberOfIssuedAuthTokens },
                { key: "sent",        value: l.numberOfSentAuthTokens },
                { key: "used",        value: l.numberOfUsedAuthTokens }
            ]
        },

        /*  the upper bound of the value axis, rounded up to a step of four ticks  */
        yMax (): number {
            const max  = Math.max(1, ...this.series.flatMap((s) => lines.map((line) => s[line.field])))
            const step = Math.max(1, 10 ** Math.floor(Math.log10(max / 4)))
            return Math.ceil(max / 4 / step) * step * 4
        },

        /*  the ticks of the value axis  */
        yTicks (): number[] {
            return [ 0, 1, 2, 3, 4 ].map((i) => (this.yMax / 4) * i)
        },

        /*  the snapshot positions labeled on the time axis  */
        xTicks (): number[] {
            const n = this.series.length
            return n <= 1 ? [ 0 ] : [ 0, Math.floor((n - 1) / 2), n - 1 ]
        },

        /*  the viewers per channel of the latest snapshot of each channel  */
        distributions (): { key: string, rows: Row[] }[] {
            const statistics = this.s.statistics
            const latest = new Map<string, API.ChannelStatistic>()
            for (const statistic of statistics?.channels ?? []) {
                const known = latest.get(statistic.channelId)
                if (known === undefined || known.timestamp < statistic.timestamp)
                    latest.set(statistic.channelId, statistic)
            }
            const total = [ ...latest.values() ].reduce((sum, s) => sum + s.numberOfViewers, 0)
            const channels = [ ...latest.values() ]
                .map((s) => ({
                    name:  this.s.channels.find((c) => c.channelId === s.channelId)?.name ?? s.channelId,
                    count: s.numberOfViewers,
                    share: total > 0 ? Math.round((s.numberOfViewers / total) * 100) : 0
                }))
                .toSorted((a, b) => b.count - a.count)
            const users   = statistics?.users ?? []
            const unknown = this.$t("stats.unknown")
            const viewport = (u: API.UserStatistic) =>
                u.viewportWidth === null || u.viewportHeight === null ? unknown : `${u.viewportWidth}×${u.viewportHeight}`
            return [
                { key: "channels",  rows: channels },
                { key: "browsers",  rows: rank(users.map((u) => u.browserType ?? unknown)) },
                { key: "devices",   rows: rank(users.map((u) => u.deviceType  ?? unknown)) },
                { key: "viewports", rows: rank(users.map(viewport)) }
            ]
        }
    },
    methods: {
        /*  the plot position of a snapshot and of a value  */
        x (index: number): number {
            const n = this.series.length
            return pad.left + (n <= 1 ? 0 : (index / (n - 1)) * (width - pad.left - pad.right))
        },
        y (value: number): number {
            return height - pad.bottom - (value / this.yMax) * (height - pad.top - pad.bottom)
        },

        /*  the path of a series  */
        pathOf (key: string): string {
            const field = lines.find((line) => line.key === key)!.field
            return this.series.map((s, i) => `${i === 0 ? "M" : "L"}${this.x(i).toFixed(1)},${this.y(s[field]).toFixed(1)}`).join(" ")
        },

        /*  follow the pointer with the crosshair  */
        hover (event: MouseEvent): void {
            const svg  = event.currentTarget as SVGSVGElement
            const rect = svg.getBoundingClientRect()
            const px   = ((event.clientX - rect.left) / rect.width) * width
            const n    = this.series.length
            const i    = n <= 1 ? 0 : Math.round(((px - pad.left) / (width - pad.left - pad.right)) * (n - 1))
            this.hovered = Math.min(n - 1, Math.max(0, i))
        },

        /*  format a timestamp as a time of day  */
        formatTime (iso: string): string {
            return DateTime.fromISO(iso).setLocale(this.s.language).toLocaleString(DateTime.TIME_SIMPLE)
        },

        /*  re-read the statistics  */
        refresh (): void {
            loadStatistics().catch(() => {})
        }
    }
})
</script>

