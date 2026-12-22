<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <EditableRoot v-bind:id="id" v-bind:model-value="modelValue" v-bind:placeholder="placeholder"
        v-bind:disabled="disabled" v-bind:submit-mode="multiline ? 'blur' : 'both'"
        v-on:update:model-value="change">
        <!--  the preview and the input fill the whole field, so a click
            anywhere starts editing and an empty field keeps its height  -->
        <EditableArea class="group flex box-border w-full overflow-hidden border border-border-light bg-transparent text-text-primary font-sans text-body-0 cursor-text hover:bg-controls-hover data-focused:outline-2 data-focused:outline-acc data-focused:-outline-offset-1 data-disabled:opacity-50 data-disabled:cursor-not-allowed"
            v-bind:class="multiline ? 'items-stretch rounded-medium' : 'items-center rounded-large'">
            <EditablePreview class="flex-1 box-border min-w-0 outline-none group-data-empty:text-text-tertiary"
                v-bind:class="multiline ? 'min-h-20 px-3 py-2 whitespace-pre-wrap wrap-anywhere' : 'min-h-[calc(1.55em+16px)] px-4 py-2 truncate'" />
            <EditableInput v-bind:as="multiline ? 'textarea' : 'input'"
                class="flex-1 box-border min-w-0 w-full m-[0px] border-0 rounded-none bg-transparent text-text-primary font-sans text-body-0 outline-none focus:outline-none read-only:bg-transparent placeholder:text-text-tertiary"
                v-bind:class="multiline ? 'min-h-20 px-3 py-2 resize-y' : 'min-h-[calc(1.55em+16px)] px-4 py-2'" />
            <i class="shrink-0 self-center pr-4 text-(length:--spacing-icon-small) text-icon-default" v-if="icon !== ''" v-bind:class="icon"></i>
        </EditableArea>
    </EditableRoot>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { EditableRoot, EditableArea, EditablePreview, EditableInput } from "reka-ui"

/*  a text field (Reka UI Editable) in the shape of the design system,
    single-line or multi-line, optionally with a trailing icon, which takes
    over its value on leaving it (and, if single-line, on pressing Enter)  */
export default defineComponent({
    name: "AppEditable",
    components: { EditableRoot, EditableArea, EditablePreview, EditableInput },
    props: {
        modelValue:  { type: String, required: true },
        id:          { type: String, default: undefined },
        placeholder: { type: String, default: "" },
        multiline:   { type: Boolean, default: false },
        icon:        { type: String, default: "" },
        disabled:    { type: Boolean, default: false }
    },
    emits: [ "update:modelValue" ],
    methods: {
        /*  take over the edited text  */
        change (value: string | null): void {
            this.$emit("update:modelValue", value ?? "")
        }
    }
})
</script>

