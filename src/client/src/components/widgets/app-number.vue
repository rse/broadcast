<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <NumberFieldRoot v-bind:model-value="Number.isFinite(modelValue) ? modelValue : null"
        v-bind:min="min" v-bind:step="1" v-bind:locale="locale" v-bind:format-options="{ useGrouping: false }"
        class="flex items-stretch border border-line rounded-[6px] bg-bg-1 focus-within:outline-2 focus-within:outline-acc focus-within:-outline-offset-1"
        v-on:update:model-value="change">
        <NumberFieldDecrement class="px-[0.6rem] py-0 border-0 rounded-none bg-transparent text-fg-2 hover:enabled:text-acc">
            <i class="fas fa-minus text-[0.7rem]"></i>
        </NumberFieldDecrement>
        <NumberFieldInput v-bind:id="id"
            class="flex-1 min-w-0 border-0 rounded-none bg-transparent text-center focus:outline-none" />
        <NumberFieldIncrement class="px-[0.6rem] py-0 border-0 rounded-none bg-transparent text-fg-2 hover:enabled:text-acc">
            <i class="fas fa-plus text-[0.7rem]"></i>
        </NumberFieldIncrement>
    </NumberFieldRoot>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { NumberFieldRoot, NumberFieldInput, NumberFieldIncrement, NumberFieldDecrement } from "reka-ui"
import { state }            from "../../app-store.js"

/*  a whole-number field with decrement and increment buttons (Reka UI
    NumberField), whose cleared value is NaN  */
export default defineComponent({
    name: "AppNumber",
    components: { NumberFieldRoot, NumberFieldInput, NumberFieldIncrement, NumberFieldDecrement },
    props: {
        modelValue: { type: Number, required: true },
        min:        { type: Number, default: undefined },
        id:         { type: String, default: undefined }
    },
    emits: [ "update:modelValue" ],
    computed: {
        /*  the locale of the number format  */
        locale (): string {
            return state.language
        }
    },
    methods: {
        /*  take over the changed number, a cleared one as NaN  */
        change (value: number | undefined): void {
            this.$emit("update:modelValue", value ?? Number.NaN)
        }
    }
})
</script>

