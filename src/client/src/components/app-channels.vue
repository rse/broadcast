<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex gap-6">
        <!--  the master list of the channels  -->
        <div class="flex flex-col shrink-0 w-64 gap-[0.35rem]">
            <button class="flex items-center gap-2 rounded-[6px] text-left" v-for="channel of s.channels" v-bind:key="channel.channelId"
                v-bind:class="{ 'border-acc-dark bg-acc-bg': channel.channelId === selectedId }" v-on:click="selectedId = channel.channelId">
                <span class="flex-1">{{ channel.name }}</span>
                <span class="chip" v-if="channel.default">{{ $t("channels.default") }}</span>
            </button>
            <form class="flex gap-2 mt-2" v-on:submit.prevent="addChannel">
                <input class="flex-1" v-model="newName" v-bind:placeholder="$t('channels.name')" />
                <button class="icon" type="submit" v-bind:disabled="newName.trim() === ''" v-bind:aria-label="$t('common.add')">
                    <i class="fas fa-plus"></i>
                </button>
            </form>
        </div>

        <!--  the detail of the selected channel with its resources  -->
        <div class="flex flex-col flex-1 gap-3 min-w-0" v-if="selected !== undefined">
            <div class="flex items-center gap-2">
                <input class="flex-1" v-bind:value="selected.name" v-on:change="rename" />
                <button v-bind:disabled="selected.default" v-on:click="defaultChannel">{{ $t("channels.makeDefault") }}</button>
                <button class="danger" v-on:click="removeChannel">
                    {{ confirming === selected.channelId ? $t("common.confirm") : $t("common.delete") }}
                </button>
            </div>
            <h3 class="mx-0 mt-2 mb-0 text-fg-5">{{ $t("channels.resources") }}</h3>
            <div class="text-fg-2" v-if="selected.resources.length === 0">{{ $t("channels.noResources") }}</div>
            <div class="flex flex-col gap-2 p-3 border rounded-[6px]" v-for="resource of selected.resources" v-bind:key="resource.resourceId"
                v-bind:class="resource.active ? 'border-acc' : 'border-line'">
                <div class="flex items-center gap-2">
                    <span class="text-fg-5 font-bold">{{ providerName(resource.providerId) }}</span>
                    <span class="chip" v-if="resource.active">{{ $t("channels.active") }}</span>
                    <span class="text-[0.85rem]" v-bind:class="resource.url === null ? 'text-risk' : 'text-safe'">
                        <i class="fas" v-bind:class="resource.url === null ? 'fa-circle-exclamation' : 'fa-circle-check'"></i>
                        {{ resource.url === null ? $t("channels.incomplete") : $t("channels.playable") }}
                    </span>
                    <span class="flex-1"></span>
                    <button class="primary" v-bind:disabled="resource.active" v-on:click="activateResource(resource)">
                        {{ $t("channels.switch") }}
                    </button>
                    <button class="danger" v-if="admin" v-on:click="removeResource(resource)">
                        {{ confirming === resource.resourceId ? $t("common.confirm") : $t("common.delete") }}
                    </button>
                </div>

                <!--  the provider parameters, which only the administrator maintains (SPEC-AM manager-resources)  -->
                <div class="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-x-4 gap-y-2" v-if="admin">
                    <div class="flex flex-col gap-[0.2rem]" v-for="key of keysOf(resource)" v-bind:key="key">
                        <label class="label" v-bind:for="`param-${resource.resourceId}-${key}`">{{ key }}</label>
                        <input v-bind:id="`param-${resource.resourceId}-${key}`" v-bind:value="valueOf(resource, key)"
                            v-on:change="saveParam(resource, key, $event)" />
                    </div>
                </div>
            </div>
            <form class="flex gap-2 mt-2" v-if="admin" v-on:submit.prevent="addResource">
                <app-select class="flex-1" v-model="newProvider" v-bind:placeholder="$t('channels.provider')"
                    v-bind:options="s.providers.map((provider) => ({ value: provider.providerId, label: provider.name }))" />
                <button type="submit" v-bind:disabled="newProvider === ''">{{ $t("channels.addResource") }}</button>
            </form>
        </div>
    </div>
</template>

<script lang="ts">
import { defineComponent }  from "vue"
import type { API }         from "broadcast-common"
import { state, role, config, notify } from "../app-store.js"
import AppSelect            from "./widgets/app-select.vue"

/*  the channels of the event with their resources (SPEC-DP master-detail,
    SPEC-UC switch-provider-failover), where the manager marks the default
    channel and switches the active resource, and the administrator also
    lays out the resources and their provider parameters  */
export default defineComponent({
    name: "AppChannels",
    components: { AppSelect },
    data () {
        return {
            s:           state,
            selectedId:  null as string | null,
            newName:     "",
            newProvider: "",
            confirming:  null as string | null
        }
    },
    computed: {
        /*  the selected channel, else the first one  */
        selected (): API.Channel | undefined {
            return this.s.channels.find((channel) => channel.channelId === this.selectedId) ?? this.s.channels[0]
        },

        /*  whether the session maintains the resources and their parameters  */
        admin (): boolean {
            return role() === "administrator"
        }
    },
    methods: {
        /*  the name of a provider  */
        providerName (providerId: string): string {
            return this.s.providers.find((provider) => provider.providerId === providerId)?.name ?? providerId
        },

        /*  the parameter keys of a resource: the ones of its provider and the stored ones  */
        keysOf (resource: API.Resource): string[] {
            const keys = this.s.providers.find((provider) => provider.providerId === resource.providerId)?.keys ?? []
            return [ ...new Set([ ...keys, ...resource.params.map((param) => param.key) ]) ]
        },

        /*  the value of a parameter of a resource  */
        valueOf (resource: API.Resource, key: string): string {
            return resource.params.find((param) => param.key === key)?.value ?? ""
        },

        /*  perform an irreversible action after a second click  */
        confirm (id: string): boolean {
            if (this.confirming === id) {
                this.confirming = null
                return true
            }
            this.confirming = id
            setTimeout(() => {
                if (this.confirming === id)
                    this.confirming = null
            }, 4000)
            return false
        },

        /*  add a channel  */
        async addChannel (): Promise<void> {
            if (await config.createChannel({ eventId: this.s.route.eventId!, name: this.newName.trim() }))
                this.newName = ""
        },

        /*  rename the selected channel  */
        rename (event: Event): void {
            const name = (event.target as HTMLInputElement).value.trim()
            if (name !== "")
                config.updateChannel({ ...this.selected!, name }).catch(() => {})
        },

        /*  make the selected channel the default one every viewer enters the
            event with (SPEC-DR single-default, initial-channel)  */
        defaultChannel (): void {
            config.updateChannel({ ...this.selected!, default: true }).catch(() => {})
        },

        /*  delete the selected channel  */
        removeChannel (): void {
            if (this.confirm(this.selected!.channelId))
                config.deleteChannel(this.selected!).catch(() => {})
        },

        /*  switch the active resource of the channel (SPEC-DR single-resource)  */
        async activateResource (resource: API.Resource): Promise<void> {
            if (await config.updateResource({ ...resource, active: true }))
                notify(this.$t("channels.switched"))
        },

        /*  add a resource of a provider to the selected channel  */
        async addResource (): Promise<void> {
            if (await config.createResource({ channelId: this.selected!.channelId, providerId: this.newProvider }))
                this.newProvider = ""
        },

        /*  delete a resource  */
        removeResource (resource: API.Resource): void {
            if (this.confirm(resource.resourceId))
                config.deleteResource(resource).catch(() => {})
        },

        /*  save a provider parameter of a resource  */
        saveParam (resource: API.Resource, key: string, event: Event): void {
            config.saveParam(resource, key, (event.target as HTMLInputElement).value.trim()).catch(() => {})
        }
    }
})
</script>

