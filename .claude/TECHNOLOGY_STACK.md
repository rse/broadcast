Technology Stack
================

Vue 3 single-page browser client (`src/client`) of the Broadcast live event portal, styled with Tailwind CSS and Reka UI.

Language and Runtime
--------------------

-   **Language**: TypeScript 6.0.3

Framework
---------

-   **Framework**: Vue 3.5.48
-   **API style**: Options API via `defineComponent` (`data`, `computed`, `methods`, `props`, `emits`) in `<script lang="ts">`
-   **Entry point**: `src/client/src/index.ts`

Project Layout
--------------

-   **Components**: `src/client/src/components/**/app-*.vue`

Build and Tooling
-----------------

-   **Dev**: `npm start dev`
-   **Build**: `npm start build`
-   **Lint**: `npm start lint`

Styling
-------

-   **Approach**: Tailwind CSS 4.3.5 (via `@tailwindcss/vite` 4.3.5)
-   **Preprocessor**: none
-   **Token files**: `src/client/src/styles/app.css` (theme tokens in `@theme`, dark overrides and element defaults in `@layer base`, shared classes in `@layer components`)
-   **Token naming**: `--color-<role>[-<variant>]` with numbered scales for surfaces and text (`--color-bg-1..3`, `--color-fg-1..5`) and semantic roles (`--color-line`, `--color-acc`, `--color-acc-dark`, `--color-acc-fg`, `--color-acc-bg`, `--color-stage-bg`, `--color-own-bg`, `--color-mod-bg/-fg`, `--color-reject-bg/-fg`, `--color-warn-bg/-fg`, `--color-safe`, `--color-iffy`, `--color-risk`); fonts as `--font-<name>`
-   **Token mapping**: Figma color variables -> `--color-<role>` in the `@theme` block of `styles/app.css` (light mode values); font families -> `--font-<name>` in `@theme`; spacing, radius, and type sizes -> `--spacing-*`, `--radius-*`, `--text-*` in the same `@theme` block, otherwise Tailwind arbitrary values (`rounded-[6px]`, `text-[0.9rem]`)
-   **Theming**: `data-theme` attribute on the `html` element; light values in `@theme`, dark overrides of the same `--color-*` tokens in `html[data-theme="dark"]` inside `@layer base`; Tailwind `dark:` variant bound to `[data-theme="dark"]` via `@custom-variant`
-   **Usage**: Tailwind utility classes on the tokens in the template (`bg-bg-2`, `text-fg-3`, `border-line`, `text-acc-fg`), plus the shared component classes (`primary`, `danger`, `icon`, `segmented`, `pill`, `chip`, `label`, `menu`, `menu-item`, `tab-list`, `tab-trigger`)
-   **Rules**: colors only via tokens, never hardcoded hex values in components; no `<style>` blocks in components; reusable styling goes into `@layer components` of `styles/app.css`

UI Library
----------

-   **Package**: `reka-ui` 2.12.0
-   **Component index**: `node_modules/reka-ui/dist/index.d.ts`
-   **Usage**: named imports of the primitives (`import { TabsRoot, TabsList, TabsTrigger, TabsContent } from "reka-ui"`), registered in `components: { … }` and used as kebab-case tags (`<tabs-root>`); form primitives are wrapped once in `src/client/src/components/widgets/` (`app-checkbox`, `app-number`, `app-date`, `app-select`, `app-time`) with `modelValue`/`update:modelValue`

Icon Library
------------

-   **Package**: `@fortawesome/fontawesome-free` 7.3.1
-   **Usage**: `<i class="fas fa-<name>"></i>` (loaded globally via `@fortawesome/fontawesome-free/js/all.min.js` and `css/all.min.css` in `index.ts`)
-   **Variants**: `fas` (solid) by default; `far` (regular) for outline glyphs (e.g. `fa-thumbs-up`, `fa-calendar`, `fa-clock`, `fa-face-smile`)
-   **Metadata**: `node_modules/@fortawesome/fontawesome-free/metadata/icons.yml`

Design Source
-------------

-   **Tool**: Figma
-   **Icon set**: Font Awesome
-   **Icon mapping**: `.claude/ICON_MAPPING.md`
-   **Component mapping**: `.claude/COMPONENT_MAPPING.md`

Conventions
-----------

-   **Naming**: files `app-<name>.vue` in kebab-case; component `name: "App<Name>"` in PascalCase; imported as `App<Name>` and used as kebab-case tags (`<app-stage>`); methods and data in camelCase
-   **Component layout**: views (screens in `<main>` of `app.vue`) in `components/views/`, Reka UI wrappers in `components/widgets/`, all other components in `components/`; root component `app.vue`, store, services, and i18n directly in `src/client/src`; styles in `styles/`, images in `assets/`
-   **Component structure**: license header comment -> `<template>` -> `<script lang="ts">` with `defineComponent({ name, components, props, emits, data, computed, methods })`, no `<style>` block (reference: `src/client/src/components/views`)
-   **Component registration**: default import with aligned `from` (`import AppStage             from "../app-stage.vue"`) and local registration in `components: { AppStage }`
-   **Code style**:
    -   4-space indentation, no semicolons, double quotes, Stroustrup brace style (`npm start lint`)
    -   imports aligned on the `from` column; relative imports with `.js` extension for TypeScript modules
    -   comments as `/*  ...  */` with two inner spaces, one short comment before each computed property and method; HTML comments `<!--  ...  -->` before template sections
    -   `v-bind:` and `v-on:` in longform, never `:` or `@`
    -   reactive store exposed as `s: state` in `data()`, mutations through store actions from `app-store.ts`
    -   all user-visible texts through `$t("<section>.<key>")` from `app-i18n.ts`, never literal strings
    -   specification references in comments as `(SPEC-<kind> <id>)`
-   **Accessibility**: form fields with `<label for>` and `id`; explicit `type` on buttons; visible focus via `focus-visible:outline-acc`; tooltips via `v-tippy`
-   **Dependencies**: exact versions in `src/client/package.json`, no ranges; updates via `npm start upd`

Notes
-----

-   Icon mapping: unknown -> `.claude/ICON_MAPPING.md`
-   Component mapping: unknown -> `.claude/COMPONENT_MAPPING.md`
-   The project uses no `--spacing-*`, `--radius-*`, or `--text-*` tokens yet; sizes are Tailwind arbitrary values until Figma variables are synced.
