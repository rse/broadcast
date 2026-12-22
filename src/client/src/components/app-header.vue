<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <header class="flex items-center py-3 border-b border-border-light bg-bg-1">
        <!--  the wordmark  -->
        <div class="flex-1 flex items-center gap-4 min-w-[250px] pl-4 max-sm:min-w-0">
            <img class="block w-auto h-10 max-sm:h-6" alt="Broadcast"
                v-bind:src="s.theme === 'dark' ? logoDark : logoLight"/>
        </div>

        <!--  the controls: view, language, theme, and user  -->
        <div class="flex items-center gap-4 px-4">
            <app-select class="w-[219px] max-sm:w-auto" v-if="overview || (s.entered && views.length > 1)"
                v-bind:aria-label="$t('header.view')" v-bind:disabled="overview"
                v-bind:model-value="overview ? 'administrator' : (s.view ?? '')"
                v-bind:options="choices.map((view) => ({ value: view, label: $t(`view.${view}`) }))"
                v-on:update:model-value="selectView" />
            <div class="segmented" role="group" v-bind:aria-label="$t('header.language')">
                <button type="button" v-for="lang of languages" v-bind:key="lang"
                    v-bind:class="{ active: s.language === lang }" v-on:click="s.language = lang">
                    {{ lang.toUpperCase() }}
                </button>
            </div>
            <div class="segmented" role="group" v-bind:aria-label="$t('header.theme')">
                <button type="button" v-bind:class="{ active: s.theme === 'dark' }" v-tippy="$t('header.dark')"
                    v-bind:aria-label="$t('header.dark')" v-on:click="s.theme = 'dark'">
                    <i class="far fa-moon text-(length:--spacing-icon-medium)"></i>
                </button>
                <button type="button" v-bind:class="{ active: s.theme === 'light' }" v-tippy="$t('header.light')"
                    v-bind:aria-label="$t('header.light')" v-on:click="s.theme = 'light'">
                    <i class="fas fa-sun text-(length:--spacing-icon-medium)"></i>
                </button>
            </div>
            <DropdownMenuRoot v-if="s.login !== null || s.admin !== null">
                <DropdownMenuTrigger class="flex items-center gap-2 pl-3 pr-[14px] py-2 border-border-light rounded-large bg-transparent text-text-secondary text-control-0 hover:enabled:border-border-light hover:enabled:bg-controls-hover hover:enabled:text-controls-active">
                    <i class="far fa-user text-(length:--spacing-icon-medium)"></i>

                    <!--  the labels of all languages in one cell, so the width fits the longest one  -->
                    <span class="grid">
                        <span class="col-start-1 row-start-1" v-for="lang of languages" v-bind:key="lang"
                            v-bind:class="{ invisible: s.language !== lang }" v-bind:aria-hidden="s.language !== lang">
                            {{ $t("header.user", {}, { locale: lang }) }}
                        </span>
                    </span>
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
        </div>
    </header>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import {
    DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal,
    DropdownMenuContent, DropdownMenuItem
} from "reka-ui"
import { API }              from "broadcast-common"
import { state, views, switchView, logout, type View } from "../app-store.js"
import AppSelect            from "./widgets/app-select.vue"
import logoLight            from "../assets/app-logo-light.svg?url"
import logoDark             from "../assets/app-logo-dark.svg?url"

/*  the header bar: the wordmark (SPEC-VD wordmark), the view selector, the
    language switch (SPEC-FR language-switch), the theme toggle (SPEC-FR
    theme-toggle), and the user menu  */
export default defineComponent({
    name: "AppHeader",
    components: {
        DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal,
        DropdownMenuContent, DropdownMenuItem,
        AppSelect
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
        selectView (view: string): void {
            switchView(view as View).catch(() => {})
        },

        /*  log out  */
        logout (): void {
            logout().catch(() => {})
        }
    }
})
</script>

