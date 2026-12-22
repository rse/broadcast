<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <CheckboxRoot v-bind:id="id" v-bind:model-value="modelValue" v-bind:disabled="disabled"
        class="flex items-center justify-center shrink-0 w-[1.1rem] h-[1.1rem] p-0 border border-line rounded-[4px] bg-bg-1 cursor-pointer hover:enabled:border-acc focus-visible:outline-2 focus-visible:outline-acc focus-visible:outline-offset-1 data-[state=checked]:border-acc-dark data-[state=checked]:bg-acc-dark"
        v-on:update:model-value="toggle">
        <CheckboxIndicator class="flex text-white text-[0.65rem]">
            <i class="fas fa-check"></i>
        </CheckboxIndicator>
    </CheckboxRoot>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { CheckboxRoot, CheckboxIndicator } from "reka-ui"

/*  a boolean checkbox (Reka UI Checkbox), labeled by a surrounding or
    referring label element  */
export default defineComponent({
    name: "AppCheckbox",
    components: { CheckboxRoot, CheckboxIndicator },
    props: {
        modelValue: { type: Boolean, required: true },
        id:         { type: String, default: undefined },
        disabled:   { type: Boolean, default: false }
    },
    emits: [ "update:modelValue" ],
    methods: {
        /*  take over the checked state  */
        toggle (value: boolean | "indeterminate" | null): void {
            this.$emit("update:modelValue", value === true)
        }
    }
})
</script>

