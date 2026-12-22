<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <SwitchRoot v-bind="$attrs" v-bind:id="id" v-bind:model-value="modelValue" v-bind:disabled="disabled"
        class="group flex box-border w-[60px] p-1 border border-primitiv-blue-3 rounded-large bg-primitiv-blue-0 hover:enabled:border-primitiv-blue-3 data-[state=checked]:justify-end data-[state=checked]:border-primitiv-blue-5 data-[state=checked]:bg-primitiv-blue-5"
        v-on:update:model-value="change">
        <SwitchThumb class="block size-5 border border-primitiv-blue-3 rounded-large bg-bg-0 group-data-[state=checked]:border-transparent" />
    </SwitchRoot>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { SwitchRoot, SwitchThumb } from "reka-ui"

/*  a switch (Reka UI Switch) in the shape of the design system, which
    passes its attributes (e.g. "aria-label") to the switch  */
export default defineComponent({
    name: "AppSwitch",
    components: { SwitchRoot, SwitchThumb },
    inheritAttrs: false,
    props: {
        modelValue: { type: Boolean, required: true },
        id:         { type: String, default: undefined },
        disabled:   { type: Boolean, default: false }
    },
    emits: [ "update:modelValue" ],
    methods: {
        /*  take over the switched value  */
        change (value: boolean): void {
            this.$emit("update:modelValue", value)
        }
    }
})
</script>
