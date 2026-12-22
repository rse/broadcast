<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex flex-wrap items-start gap-2" v-if="tags.length > 0">
        <app-tag v-for="tag of tags" v-bind:key="tag" v-bind:color="color">{{ tag }}</app-tag>
    </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import AppTag               from "./app-tag.vue"

/*  the colors of the tags (see AppTag)  */
type Color = "grey" | "white" | "brown" | "blue" | "darkblue"

/*  the tag row of a message or a question (Figma "tags"), whose padding
    is given by the embedding component  */
export default defineComponent({
    name: "AppTags",
    components: { AppTag },
    props: {
        tags:  { type: Array as PropType<string[]>, required: true },
        color: { type: String as PropType<Color>, default: "grey" }
    }
})
</script>
