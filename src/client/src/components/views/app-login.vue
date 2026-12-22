<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex justify-center px-4 py-12">
        <div class="flex flex-col gap-4 w-full max-w-128 p-8 border border-line rounded-[6px] bg-bg-1" v-if="s.landing !== null">
            <h1 class="m-0 text-fg-5">{{ s.landing.title }}</h1>
            <div class="text-fg-2">{{ period }}</div>
            <p class="m-0" v-if="s.landing.description !== ''">{{ s.landing.description }}</p>
            <div class="px-3 py-2 rounded-[6px] bg-warn-bg text-warn-fg" v-if="s.landing.state === 'planning'">{{ $t("login.planning") }}</div>
            <div class="px-3 py-2 rounded-[6px] bg-warn-bg text-warn-fg" v-if="s.landing.state === 'finished'">{{ $t("login.finished") }}</div>
            <div class="html-info" v-if="s.landing.loginInfo !== ''" v-html="s.landing.loginInfo"></div>

            <!--  step 1: the email address, read-only when the URL carries it  -->
            <form class="flex flex-col gap-2" v-on:submit.prevent="requestToken">
                <label class="label" for="login-email">{{ $t("login.email") }}</label>
                <input id="login-email" type="email" autocomplete="email" required
                    v-model="email" v-bind:readonly="s.route.user !== null || sent" />
                <button class="primary" type="submit" v-if="!sent && !automatic" v-bind:disabled="busy || email === ''">
                    {{ $t("login.request") }}
                </button>
            </form>

            <!--  step 2: the token from the email, or the consent of an automatic access  -->
            <form class="flex flex-col gap-2" v-if="sent || automatic" v-on:submit.prevent="enter">
                <template v-if="!automatic">
                    <div class="text-fg-2 text-[0.9rem]">{{ $t("login.sent", { email }) }}</div>
                    <label class="label" for="login-token">{{ $t("login.token") }}</label>
                    <input id="login-token" class="text-[1.4rem] text-center tracking-[0.15em]" inputmode="numeric" autocomplete="one-time-code"
                        placeholder="123-456" required v-bind:value="token" v-on:input="typeToken" />
                </template>
                <label class="flex items-center gap-2" v-if="s.landing.loginInfoToBeAccepted">
                    <app-checkbox v-model="consent" />
                    {{ $t("login.consent") }}
                </label>
                <div class="flex justify-between gap-2">
                    <button type="button" v-if="!automatic" v-on:click="restart">{{ $t("login.other") }}</button>
                    <button class="primary" type="submit"
                        v-bind:disabled="busy || (!automatic && token.length < 7) || (s.landing.loginInfoToBeAccepted && !consent)">
                        {{ $t("login.enter") }}
                    </button>
                </div>
            </form>

            <!--  the watching without any login, where the event allows it (SPEC-DR anonymous-viewing)  -->
            <button type="button" class="self-start" v-if="s.watchable" v-bind:disabled="busy" v-on:click="watch">
                <i class="fas fa-eye"></i> {{ $t("login.watch") }}
            </button>
        </div>
    </div>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import { DateTime }         from "luxon"
import { state, challenge, login, watchAnonymously } from "../../app-store.js"
import AppCheckbox          from "../widgets/app-checkbox.vue"

/*  the landing page of an event with the two-factor login (SPEC-DP
    two-factor-login) and its consent gate (SPEC-DP consent-gate), carrying
    the email of a personalized URL and the token of an automatic-access URL
    (SPEC-UC authenticate-prefilled, authenticate-auto)  */
export default defineComponent({
    name: "AppLogin",
    components: { AppCheckbox },
    data () {
        return {
            s:       state,
            email:   state.route.user ?? "",
            token:   "",
            consent: false,
            sent:    false,
            busy:    false
        }
    },
    computed: {
        /*  whether the URL carries a pre-generated token  */
        automatic (): boolean {
            return this.s.route.user !== null && this.s.route.token !== null
        },

        /*  the planned period of the event  */
        period (): string {
            const landing = this.s.landing
            if (landing === null)
                return ""
            const begin = DateTime.fromISO(landing.begin).setLocale(this.s.language)
            const end   = DateTime.fromISO(landing.end).setLocale(this.s.language)
            return `${begin.toLocaleString(DateTime.DATETIME_MED)} – ${end.toLocaleString(DateTime.TIME_SIMPLE)}`
        }
    },
    methods: {
        /*  request the login challenge, which mails the token  */
        async requestToken (): Promise<void> {
            this.busy = true
            this.sent = await challenge(this.email)
            this.busy = false
        },

        /*  accept a typed or pasted token in the "NNN-NNN" form (SPEC-LC token-format)  */
        typeToken (event: Event): void {
            const input  = event.target as HTMLInputElement
            const digits = input.value.replace(/\D/g, "").slice(0, 6)
            this.token   = digits.length > 3 ? `${digits.slice(0, 3)}-${digits.slice(3)}` : digits
            input.value  = this.token
        },

        /*  exchange the token for a session and enter the event  */
        async enter (): Promise<void> {
            this.busy = true
            const token = this.automatic ? this.s.route.token! : this.token
            const entered = await login(this.email, token, this.consent)
            this.busy = false

            /*  fall back to the regular login once an embedded token fails  */
            if (!entered && this.automatic)
                this.s.route.token = null
        },

        /*  start over with another email address  */
        restart (): void {
            this.sent  = false
            this.token = ""
            if (this.s.route.user === null)
                this.email = ""
        },

        /*  watch the stream without any login  */
        async watch (): Promise<void> {
            this.busy = true
            await watchAnonymously()
            this.busy = false
        }
    }
})
</script>

