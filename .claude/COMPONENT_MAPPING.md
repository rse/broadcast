Component Mapping
=================

Source: Figma -> target: Vue components of `src/client` and `reka-ui` 2.12.0

Mapping ui library components
-----------------------------

| Figma name | Library component |
| ---------- | ----------------- |

Mapping own components
----------------------

| Figma name       | Component name                 | Code path                                                                   |
| ---------------- | ------------------------------ | --------------------------------------------------------------------------- |
| button           | native `<button>` (kept as is) | `src/client/src/styles/app.css` (`button`, `button.primary`, `button.icon`) |
| content_switcher | `.segmented` button group      | `src/client/src/styles/app.css` (`.segmented`, `.segmented button.active`)  |
| select           | AppSelect                      | `src/client/src/components/widgets/app-select.vue`                          |
| text-input       | AppEditable                    | `src/client/src/components/widgets/app-editable.vue`                        |
| text-input-field | AppEditable (`multiline`)      | `src/client/src/components/widgets/app-editable.vue`                        |
