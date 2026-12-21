<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <header class="flex items-center gap-3 px-4 py-[0.6rem] border-b border-line bg-bg-1">
        <img class="block w-auto h-8 max-sm:h-6" alt="Broadcast"
            v-bind:src="s.theme === 'dark' ? logoDark : logoLight"/>
        <div class="flex-1"></div>
        <SelectRoot v-if="overview || (s.entered && views.length > 1)"
            v-bind:model-value="overview ? 'administrator' : (s.view ?? undefined)"
            v-bind:disabled="overview" v-on:update:model-value="selectView">
            <SelectTrigger class="flex items-center justify-between gap-2 min-w-48 px-[0.9rem] py-[0.4rem] border border-line rounded-full bg-bg-1 text-fg-4 font-sans text-[0.95rem] cursor-pointer hover:enabled:border-acc max-sm:min-w-0"
                v-bind:aria-label="$t('header.view')">
                <SelectValue></SelectValue>
                <i class="fas fa-chevron-down" v-if="!overview"></i>
            </SelectTrigger>
            <SelectPortal>
                <SelectContent class="menu"
                    position="popper" v-bind:side-offset="4">
                    <SelectViewport>
                        <SelectItem class="menu-item"
                            v-for="view of choices" v-bind:key="view" v-bind:value="view">
                            <SelectItemText>{{ $t(`view.${view}`) }}</SelectItemText>
                        </SelectItem>
                    </SelectViewport>
                </SelectContent>
            </SelectPortal>
        </SelectRoot>
        <div class="segmented" role="group" v-bind:aria-label="$t('header.language')">
            <button v-for="lang of languages" v-bind:key="lang"
                v-bind:class="{ active: s.language === lang }" v-on:click="s.language = lang">
                {{ lang.toUpperCase() }}
            </button>
        </div>
        <div class="segmented" role="group" v-bind:aria-label="$t('header.theme')">
            <button v-bind:class="{ active: s.theme === 'dark' }" v-tippy="$t('header.dark')"
                v-on:click="s.theme = 'dark'">
                <i class="fas fa-moon"></i>
            </button>
            <button v-bind:class="{ active: s.theme === 'light' }" v-tippy="$t('header.light')"
                v-on:click="s.theme = 'light'">
                <i class="fas fa-sun"></i>
            </button>
        </div>
        <DropdownMenuRoot v-if="s.login !== null || s.admin !== null">
            <DropdownMenuTrigger class="flex items-center gap-2 px-[0.9rem] py-[0.4rem] border border-line rounded-full bg-bg-1 text-fg-4 font-sans text-[0.95rem] cursor-pointer hover:enabled:border-acc">
                <i class="fas fa-user"></i>
                {{ $t("header.user") }}
            </DropdownMenuTrigger>
            <DropdownMenuPortal>
                <DropdownMenuContent class="menu"
                    align="end" v-bind:side-offset="4">
                    <DropdownMenuItem class="menu-item"
                        v-on:select="logout">
                        <i class="fas fa-right-from-bracket"></i>
                        {{ $t("header.logout") }}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenuPortal>
        </DropdownMenuRoot>
    </header>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import {
    SelectRoot, SelectTrigger, SelectValue, SelectPortal, SelectContent,
    SelectViewport, SelectItem, SelectItemText,
    DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal,
    DropdownMenuContent, DropdownMenuItem,
    type AcceptableValue
} from "reka-ui"
import { API }              from "broadcast-common"
import { state, views, switchView, logout, type View } from "./app-store.js"
import logoLight            from "./app-logo-light.svg?url"
import logoDark             from "./app-logo-dark.svg?url"

/*  the header bar: the wordmark (SPEC-VD wordmark), the view selector, the
    language switch (SPEC-FR language-switch), the theme toggle (SPEC-FR
    theme-toggle), and the user menu  */
export default defineComponent({
    name: "AppHeader",
    components: {
        SelectRoot, SelectTrigger, SelectValue, SelectPortal, SelectContent,
        SelectViewport, SelectItem, SelectItemText,
        DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal,
        DropdownMenuContent, DropdownMenuItem
    },
    data () {
        return {
            s:         state,
            languages: API.languages,
            logoLight,
            logoDark
        }
    },
    computed: {
        views (): View[] {
            return views()
        },

        /*  whether the administrator is on the event overview, where it acts as such only  */
        overview (): boolean {
            return this.s.route.eventId === null && this.s.admin !== null
        },

        /*  the views to select from, fixed to the administrator on the overview  */
        choices (): string[] {
            return this.overview ? [ "administrator" ] : this.views
        }
    },
    methods: {
        /*  switch the view of the event  */
        selectView (view: AcceptableValue): void {
            switchView(view as View).catch(() => {})
        },

        /*  log out  */
        logout (): void {
            logout().catch(() => {})
        }
    }
})
</script>

