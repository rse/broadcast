<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex gap-6 box-border h-full p-4 max-lg:flex-col max-lg:h-auto" v-if="s.event !== null">
        <!--  the stage is stacked above the sidebar on small screens (SPEC-DP video-sidebar)  -->
        <app-stage class="flex-1 min-w-0 self-start max-lg:self-stretch"></app-stage>
        <template v-if="interactive">
            <span class="self-stretch shrink-0 w-px mx-1 bg-border-light max-lg:hidden"></span>
            <app-sidebar class="w-[458px] shrink-0 max-lg:w-auto max-lg:h-[70vh]"></app-sidebar>
        </template>
    </div>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { state }            from "../../app-store.js"
import AppStage             from "../app-stage.vue"
import AppSidebar           from "../app-sidebar.vue"

/*  the screen of the attendee (Figma "Attendee"): the stage, a divider,
    and the tabbed sidebar of the interaction (SPEC-DP video-sidebar)  */
export default defineComponent({
    name: "AppAttendee",
    components: { AppStage, AppSidebar },
    data () {
        return {
            s: state
        }
    },
    computed: {
        /*  whether the event enables any tab of the sidebar for a known attendee  */
        interactive (): boolean {
            const event = this.s.event!
            return !this.s.anonymous
                && (event.questionsEnabled || event.appEnabled || event.chatEnabled || event.supportEnabled)
        }
    }
})
</script>
