<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <TimeFieldRoot v-bind:id="id" v-bind:model-value="value" v-bind:locale="locale" v-bind:hour-cycle="24"
        v-slot="{ segments }"
        class="flex items-center gap-[0.1rem] box-border px-4 py-2 border border-border-light rounded-large bg-transparent text-text-primary font-sans text-body-0 hover:bg-controls-hover focus-within:outline-2 focus-within:outline-acc focus-within:-outline-offset-1"
        v-on:update:model-value="change">
        <template v-for="(item, i) of segments" v-bind:key="i">
            <TimeFieldInput v-if="item.part === 'literal'" v-bind:part="item.part" class="text-fg-2">
                {{ item.value }}
            </TimeFieldInput>
            <TimeFieldInput v-else v-bind:part="item.part"
                class="px-[0.1rem] rounded-[3px] tabular-nums outline-none focus:bg-acc-bg focus:text-acc-fg data-placeholder:text-fg-1">
                {{ item.value }}
            </TimeFieldInput>
        </template>
        <span class="flex-1"></span>
        <i class="fas fa-chevron-down text-(length:--spacing-icon-small) text-icon-default" aria-hidden="true"></i>
    </TimeFieldRoot>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { TimeFieldRoot, TimeFieldInput, type TimeValue } from "reka-ui"
import { Time, parseTime }  from "@internationalized/date"
import { state }            from "../../app-store.js"

/*  a time-of-day field (Reka UI TimeField), whose value is an "HH:mm"
    string, empty while incomplete  */
export default defineComponent({
    name: "AppTime",
    components: { TimeFieldRoot, TimeFieldInput },
    props: {
        modelValue: { type: String, required: true },
        id:         { type: String, default: undefined }
    },
    emits: [ "update:modelValue" ],
    computed: {
        /*  the time value of the field  */
        value (): Time | undefined {
            return this.modelValue === "" ? undefined : parseTime(this.modelValue)
        },

        /*  the locale of the time format  */
        locale (): string {
            return state.language
        }
    },
    methods: {
        /*  take over the changed time  */
        change (value: TimeValue | undefined): void {
            this.$emit("update:modelValue", value === undefined ? "" :
                `${String(value.hour).padStart(2, "0")}:${String(value.minute).padStart(2, "0")}`)
        }
    }
})
</script>

