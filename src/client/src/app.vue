<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex flex-col w-screen h-screen bg-bg-1 text-fg-3">
        <app-header></app-header>
        <div class="px-4 py-1 bg-warn-bg text-warn-fg text-[0.85rem] text-center" v-if="!s.online">
            <i class="fas fa-plug-circle-xmark"></i>
            {{ $t("app.offline") }}
        </div>
        <main class="flex-1 min-h-0 overflow-auto">
            <app-overview v-if="s.route.eventId === null"></app-overview>
            <app-login v-else-if="!s.entered && s.admin === null && s.login === null"></app-login>
            <app-attendee v-else-if="s.view === 'attendee'"></app-attendee>
            <app-board v-else-if="s.view === 'moderator-chat'" mode="chat"></app-board>
            <app-board v-else-if="s.view === 'moderator-qa'" mode="qa"></app-board>
            <app-support v-else-if="s.view === 'moderator-support'"></app-support>
            <app-presenter v-else-if="s.view === 'presenter'"></app-presenter>
            <app-manager v-else-if="s.view === 'manager'"></app-manager>
        </main>
        <div class="fixed right-4 bottom-4 z-100 flex flex-col gap-2 max-w-96">
            <transition-group
                enter-active-class="transition-opacity duration-150 ease-[ease]"
                leave-active-class="transition-opacity duration-150 ease-[ease]"
                enter-from-class="opacity-0"
                leave-to-class="opacity-0">
                <div class="flex items-baseline gap-2 px-[0.9rem] py-[0.6rem] border rounded-[6px] shadow-[0_0.25rem_0.75rem_rgb(0_0_0/20%)] text-[0.9rem]"
                    v-for="notice of s.notices" v-bind:key="notice.id"
                    v-bind:class="notice.error ? 'border-reject-fg bg-reject-bg text-reject-fg' : 'border-line bg-bg-2'">
                    <i class="fas" v-bind:class="notice.error ? 'fa-circle-exclamation' : 'fa-circle-info'"></i>
                    {{ notice.text }}
                </div>
            </transition-group>
        </div>
    </div>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { state }            from "./app-store.js"
import AppHeader            from "./components/app-header.vue"
import AppLogin             from "./components/views/app-login.vue"
import AppOverview          from "./components/views/app-overview.vue"
import AppAttendee          from "./components/views/app-attendee.vue"
import AppBoard             from "./components/views/app-board.vue"
import AppSupport           from "./components/views/app-support.vue"
import AppPresenter         from "./components/views/app-presenter.vue"
import AppManager           from "./components/views/app-manager.vue"

/*  the application shell: the header, the screen of the current view, the
    notices, and the indicator of a failed real-time connection  */
export default defineComponent({
    name: "App",
    components: {
        AppHeader,
        AppLogin,
        AppOverview,
        AppAttendee,
        AppBoard,
        AppSupport,
        AppPresenter,
        AppManager
    },
    data () {
        return {
            s: state
        }
    }
})
</script>

