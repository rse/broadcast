<!--
**
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
**
-->

<template>
    <div class="flex items-center gap-1 box-border w-full max-w-[500px] pl-1 border border-border-dark rounded-large">
        <!--  the first selection as a chip, the further ones hinted by dots and counted  -->
        <div class="flex flex-1 items-center gap-1 min-w-0 overflow-hidden">
            <app-tag v-if="chips.length > 0" small interactive active
                v-bind:removable="!fixed(chips[0])" v-bind:disabled="disabled"
                v-on:remove="remove(chips[0].value)">
                {{ chips[0].label }}
            </app-tag>
            <span class="self-end text-body-minus-1 text-text-secondary" v-if="chips.length > 1">...</span>
            <span class="px-2 text-body-minus-2 text-text-tertiary truncate" v-if="chips.length === 0">{{ placeholder }}</span>
        </div>
        <span class="flex shrink-0 items-center justify-center size-6 p-[2px] rounded-small bg-controls-hover text-body-minus-1 text-text-secondary"
            v-if="chips.length > 1">{{ chips.length }}</span>

        <!--  the menu of all options, grouped, single-choice groups as radio items  -->
        <DropdownMenuRoot>
            <DropdownMenuTrigger class="flex shrink-0 items-center justify-center p-2 border-none rounded-large bg-transparent text-icon-default hover:enabled:bg-controls-hover"
                v-bind:disabled="disabled" v-bind:aria-label="label">
                <i class="fas fa-chevron-down text-(length:--spacing-icon-small)"></i>
            </DropdownMenuTrigger>
            <DropdownMenuPortal>
                <DropdownMenuContent class="menu min-w-48" align="end" v-bind:side-offset="4">
                    <template v-for="group of groups" v-bind:key="group.key">
                        <DropdownMenuLabel class="label px-3 py-1">{{ group.label }}</DropdownMenuLabel>
                        <DropdownMenuRadioGroup v-if="group.single"
                            v-bind:model-value="modelValue.find((value) => groupOf(value) === group.key)"
                            v-on:update:model-value="pick(group.key, String($event))">
                            <DropdownMenuRadioItem class="menu-item"
                                v-for="option of optionsOf(group.key)" v-bind:key="option.value" v-bind:value="option.value">
                                <i class="fas fa-check w-4" v-bind:class="{ invisible: !modelValue.includes(option.value) }"></i>
                                {{ option.label }}
                            </DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                        <template v-else>
                            <DropdownMenuCheckboxItem class="menu-item"
                                v-for="option of optionsOf(group.key)" v-bind:key="option.value"
                                v-bind:model-value="modelValue.includes(option.value)"
                                v-on:update:model-value="toggle(option.value)"
                                v-on:select.prevent>
                                <i class="fas w-4" v-bind:class="modelValue.includes(option.value) ? 'fa-square-check' : 'fa-square'"></i>
                                {{ option.label }}
                            </DropdownMenuCheckboxItem>
                        </template>
                    </template>
                </DropdownMenuContent>
            </DropdownMenuPortal>
        </DropdownMenuRoot>
    </div>
</template>

<script lang="ts">
import { defineComponent, type PropType } from "vue"
import {
    DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal, DropdownMenuContent,
    DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuCheckboxItem
} from "reka-ui"
import AppTag               from "../app-tag.vue"

/*  an option of the selection  */
type Option = { value: string, label: string, group: string }

/*  a group of options, where a single-choice group always keeps one option  */
type Group = { key: string, label: string, single?: boolean }

/*  a multi-selection (Figma "Multiselect", Reka UI DropdownMenu) in the
    shape of the design system: the selections as removable chips and
    a menu of the grouped options  */
export default defineComponent({
    name: "AppMultiselect",
    components: {
        DropdownMenuRoot, DropdownMenuTrigger, DropdownMenuPortal, DropdownMenuContent,
        DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuCheckboxItem,
        AppTag
    },
    props: {
        modelValue:  { type: Array as PropType<string[]>, required: true },
        options:     { type: Array as PropType<Option[]>, required: true },
        groups:      { type: Array as PropType<Group[]>, required: true },
        label:       { type: String, default: "" },
        placeholder: { type: String, default: "" },
        disabled:    { type: Boolean, default: false }
    },
    emits: [ "update:modelValue" ],
    computed: {
        /*  the selected options in the order of the groups  */
        chips (): Option[] {
            return this.groups.flatMap((group) => this.optionsOf(group.key))
                .filter((option) => this.modelValue.includes(option.value))
        }
    },
    methods: {
        /*  the options of a group  */
        optionsOf (key: string): Option[] {
            return this.options.filter((option) => option.group === key)
        },

        /*  the group of a selected value  */
        groupOf (value: string): string | undefined {
            return this.options.find((option) => option.value === value)?.group
        },

        /*  whether a selection belongs to a single-choice group and stays  */
        fixed (option: Option): boolean {
            return this.groups.some((group) => group.key === option.group && group.single === true)
        },

        /*  choose the option of a single-choice group  */
        pick (key: string, value: string): void {
            this.$emit("update:modelValue", [ ...this.modelValue.filter((v) => this.groupOf(v) !== key), value ])
        },

        /*  add or remove an option of a multi-choice group  */
        toggle (value: string): void {
            this.$emit("update:modelValue", this.modelValue.includes(value) ?
                this.modelValue.filter((v) => v !== value) : [ ...this.modelValue, value ])
        },

        /*  remove a selection by its chip  */
        remove (value: string): void {
            this.$emit("update:modelValue", this.modelValue.filter((v) => v !== value))
        }
    }
})
</script>
