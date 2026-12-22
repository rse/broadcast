<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <DatePickerRoot v-bind:id="id" v-bind:model-value="value" v-bind:granularity="mode === 'date' ? 'day' : 'minute'"
        v-bind:locale="locale" v-bind:hour-cycle="24" v-bind:week-starts-on="1" v-bind:close-on-select="mode === 'date'"
        v-on:update:model-value="change">
        <DatePickerField v-slot="{ segments }"
            class="flex items-center gap-[0.1rem] box-border px-4 py-2 border border-border-light rounded-large bg-transparent text-text-primary font-sans text-body-0 hover:bg-controls-hover focus-within:outline-2 focus-within:outline-acc focus-within:-outline-offset-1">
            <template v-for="(item, i) of segments" v-bind:key="i">
                <DatePickerInput v-if="item.part === 'literal'" v-bind:part="item.part" class="text-fg-2">
                    {{ item.value }}
                </DatePickerInput>
                <DatePickerInput v-else v-bind:part="item.part"
                    class="px-[0.1rem] rounded-[3px] tabular-nums outline-none focus:bg-acc-bg focus:text-acc-fg data-placeholder:text-fg-1">
                    {{ item.value }}
                </DatePickerInput>
            </template>
            <span class="flex-1"></span>
            <DatePickerTrigger class="flex items-center p-[0px] border-0 bg-transparent text-icon-default hover:enabled:bg-transparent hover:enabled:text-controls-active"
                v-bind:aria-label="$t('common.calendar')">
                <i class="far fa-calendar text-(length:--spacing-icon-small)"></i>
            </DatePickerTrigger>
        </DatePickerField>
        <DatePickerContent class="menu p-3" v-bind:side-offset="4" align="end">
            <DatePickerCalendar v-slot="{ weekDays, grid }">
                <DatePickerHeader class="flex items-center justify-between mb-2">
                    <DatePickerPrev class="icon"><i class="fas fa-chevron-left"></i></DatePickerPrev>
                    <DatePickerHeading class="text-fg-5 font-bold"></DatePickerHeading>
                    <DatePickerNext class="icon"><i class="fas fa-chevron-right"></i></DatePickerNext>
                </DatePickerHeader>
                <DatePickerGrid class="border-collapse select-none" v-for="month of grid" v-bind:key="month.value.toString()">
                    <DatePickerGridHead>
                        <DatePickerGridRow class="flex">
                            <DatePickerHeadCell class="w-8 text-fg-2 text-[0.75rem] font-normal" v-for="day of weekDays" v-bind:key="day">
                                {{ day }}
                            </DatePickerHeadCell>
                        </DatePickerGridRow>
                    </DatePickerGridHead>
                    <DatePickerGridBody>
                        <DatePickerGridRow class="flex" v-for="(week, w) of month.rows" v-bind:key="w">
                            <DatePickerCell class="p-0" v-for="day of week" v-bind:key="day.toString()" v-bind:date="day">
                                <DatePickerCellTrigger v-bind:day="day" v-bind:month="month.value"
                                    class="flex items-center justify-center w-8 h-8 rounded-full text-fg-4 text-[0.85rem] cursor-pointer outline-none hover:bg-acc-bg focus-visible:outline-2 focus-visible:outline-acc data-outside-view:text-fg-1 data-today:font-bold data-selected:bg-acc-dark data-selected:text-white">
                                </DatePickerCellTrigger>
                            </DatePickerCell>
                        </DatePickerGridRow>
                    </DatePickerGridBody>
                </DatePickerGrid>
            </DatePickerCalendar>
        </DatePickerContent>
    </DatePickerRoot>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import {
    DatePickerRoot, DatePickerField, DatePickerInput, DatePickerTrigger, DatePickerContent,
    DatePickerCalendar, DatePickerHeader, DatePickerPrev, DatePickerHeading, DatePickerNext,
    DatePickerGrid, DatePickerGridHead, DatePickerGridBody, DatePickerGridRow, DatePickerHeadCell,
    DatePickerCell, DatePickerCellTrigger
} from "reka-ui"
import {
    type DateValue, parseDate, parseAbsoluteToLocal, toCalendarDateTime, toZoned, getLocalTimeZone
} from "@internationalized/date"
import { state }            from "../../app-store.js"

/*  a date or date-time field with a calendar (Reka UI DatePicker), whose
    value is an ISO date ("yyyy-mm-dd") or an ISO timestamp in UTC, shown
    and edited in the local time zone, and empty while incomplete  */
export default defineComponent({
    name: "AppDate",
    components: {
        DatePickerRoot, DatePickerField, DatePickerInput, DatePickerTrigger, DatePickerContent,
        DatePickerCalendar, DatePickerHeader, DatePickerPrev, DatePickerHeading, DatePickerNext,
        DatePickerGrid, DatePickerGridHead, DatePickerGridBody, DatePickerGridRow, DatePickerHeadCell,
        DatePickerCell, DatePickerCellTrigger
    },
    props: {
        modelValue: { type: String, required: true },
        mode:       { type: String as PropType<"date" | "datetime">, default: "date" },
        id:         { type: String, default: undefined }
    },
    emits: [ "update:modelValue" ],
    computed: {
        /*  the date value of the field  */
        value (): DateValue | undefined {
            if (this.modelValue === "")
                return undefined
            return this.mode === "date" ?
                parseDate(this.modelValue) :
                toCalendarDateTime(parseAbsoluteToLocal(this.modelValue))
        },

        /*  the locale of the date format  */
        locale (): string {
            return state.language
        }
    },
    methods: {
        /*  take over the changed date  */
        change (value: DateValue | undefined): void {
            if (value === undefined)
                this.$emit("update:modelValue", "")
            else if (this.mode === "date")
                this.$emit("update:modelValue", value.toString())
            else
                this.$emit("update:modelValue", toZoned(value, getLocalTimeZone()).toDate().toISOString())
        }
    }
})
</script>

