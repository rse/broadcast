<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <SelectRoot v-bind:model-value="modelValue === '' ? undefined : modelValue" v-bind:disabled="disabled"
        v-on:update:model-value="select">
        <SelectTrigger v-bind:id="id"
            class="flex items-center justify-between gap-2 box-border px-[0.7rem] py-[0.45rem] border border-line rounded-[6px] bg-bg-1 text-fg-4 font-sans text-[0.95rem] text-left cursor-pointer hover:enabled:border-acc focus-visible:outline-2 focus-visible:outline-acc focus-visible:-outline-offset-1 data-placeholder:text-fg-1">
            <SelectValue v-bind:placeholder="placeholder"></SelectValue>
            <i class="fas fa-chevron-down text-[0.75rem] text-fg-2"></i>
        </SelectTrigger>
        <SelectPortal>
            <SelectContent class="menu min-w-(--reka-select-trigger-width)" position="popper" v-bind:side-offset="4">
                <SelectViewport>
                    <SelectItem class="menu-item" v-for="option of options" v-bind:key="option.value" v-bind:value="option.value">
                        <SelectItemText>{{ option.label }}</SelectItemText>
                    </SelectItem>
                </SelectViewport>
            </SelectContent>
        </SelectPortal>
    </SelectRoot>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import {
    SelectRoot, SelectTrigger, SelectValue, SelectPortal, SelectContent,
    SelectViewport, SelectItem, SelectItemText, type AcceptableValue
} from "reka-ui"

/*  a select list of string values (Reka UI Select), shaped like the other
    fields, whose empty value shows the placeholder  */
export default defineComponent({
    name: "AppSelect",
    components: {
        SelectRoot, SelectTrigger, SelectValue, SelectPortal, SelectContent,
        SelectViewport, SelectItem, SelectItemText
    },
    props: {
        modelValue:  { type: String, required: true },
        options:     { type: Array as PropType<{ value: string, label: string }[]>, required: true },
        id:          { type: String, default: undefined },
        placeholder: { type: String, default: "" },
        disabled:    { type: Boolean, default: false }
    },
    emits: [ "update:modelValue" ],
    methods: {
        /*  take over the selected value  */
        select (value: AcceptableValue): void {
            this.$emit("update:modelValue", String(value))
        }
    }
})
</script>

