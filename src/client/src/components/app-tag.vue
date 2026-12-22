<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <!--  an interactive tag toggles on a click, a removable one carries its own remove button  -->
    <span class="inline-flex shrink-0 items-center gap-2 rounded-large whitespace-nowrap"
        v-bind:class="[ small ? 'text-body-minus-2' : 'text-body-minus-1', shape ]">
        <button type="button" class="flex items-center gap-2 p-0 border-none rounded-none bg-transparent text-inherit text-[length:inherit] font-[inherit] leading-[inherit] hover:enabled:border-none"
            v-if="interactive" v-bind:aria-pressed="active" v-bind:disabled="disabled" v-on:click="$emit('toggle')">
            <i class="text-(length:--spacing-icon-small)" v-bind:class="icon" v-if="icon !== '' && active"></i>
            <slot></slot>
        </button>
        <template v-else>
            <i class="text-(length:--spacing-icon-small)" v-bind:class="icon" v-if="icon !== ''"></i>
            <slot></slot>
        </template>
        <button type="button" class="flex items-center p-0 border-none bg-transparent text-inherit hover:enabled:border-none"
            v-if="removable" v-bind:aria-label="$t('common.delete')" v-bind:disabled="disabled" v-on:click="$emit('remove')">
            <i class="fas fa-xmark text-(length:--spacing-icon-small)"></i>
        </button>
    </span>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"

/*  the colors of a static tag: the lane states, the question tags, and
    the marks of own and new messages  */
type Color = "grey" | "white" | "brown" | "blue" | "darkblue"

/*  the shapes of a static tag per color  */
const colors: Record<Color, string> = {
    grey:     "px-2 py-1 bg-controls-hover text-primitiv-grey-5",
    white:    "px-2 py-1 border border-border-light bg-primitiv-white text-primitiv-grey-5",
    brown:    "px-2 py-1 bg-brown-1 text-brown-5",
    blue:     "px-2 py-1 bg-primitiv-blue-1 text-primitiv-blue-5",
    darkblue: "px-2 py-1 bg-primitiv-blue-5 text-text-inverted"
}

/*  a tag (Figma "tag" and "tag_interactive"): a static badge of a lane
    state or a question tag, or an interactive filter chip which toggles
    and may be removable  */
export default defineComponent({
    name: "AppTag",
    props: {
        color:       { type: String as PropType<Color>, default: "grey" },
        interactive: { type: Boolean, default: false },
        active:      { type: Boolean, default: false },
        removable:   { type: Boolean, default: false },
        small:       { type: Boolean, default: false },
        icon:        { type: String, default: "" },
        disabled:    { type: Boolean, default: false }
    },
    emits: [ "toggle", "remove" ],
    computed: {
        /*  the shape of the tag by its kind and state  */
        shape (): string {
            if (!this.interactive && !this.removable)
                return colors[this.color]
            if (this.active)
                return `py-1 bg-controls-active text-text-inverted ${this.removable ? "pl-2 pr-[6px]" : this.small ? "px-2" : "pl-[10px] pr-3"}`
            return `py-1 border border-border-light ${this.small ? "px-2 bg-controls-hover text-controls-active" : "px-3 text-text-secondary"}`
        }
    }
})
</script>
