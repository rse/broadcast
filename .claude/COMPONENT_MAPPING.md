Component Mapping
=================

Source: Figma -> target: Vue components of `src/client` and `reka-ui` 2.12.0

Mapping ui library components
-----------------------------

| Figma name | Library component                                                                  |
| ---------- | ---------------------------------------------------------------------------------- |
| tab_group  | `TabsRoot`, `TabsList`, `TabsTrigger`, `TabsContent` (`.tab-list`, `.tab-trigger`) |

Mapping own components
----------------------

| Figma name                  | Component name                        | Code path                                                                   |
| --------------------------- | ------------------------------------- | --------------------------------------------------------------------------- |
| agenda                      | AppStageAgenda                        | `src/client/src/components/app-stage-agenda.vue`                            |
| agenda_item                 | AppStageAgenda (item row)             | `src/client/src/components/app-stage-agenda.vue`                            |
| button                      | native `<button>` (kept as is)        | `src/client/src/styles/app.css` (`button`, `button.primary`, `button.icon`) |
| chat-message_attendee-view  | AppMessage                            | `src/client/src/components/app-message.vue`                                 |
| chat_message                | AppMessage                            | `src/client/src/components/app-message.vue`                                 |
| chat_message_moderator-view | AppCard                               | `src/client/src/components/app-card.vue`                                    |
| chat_message_quote          | AppMessage (inline quote)             | `src/client/src/components/app-message.vue`                                 |
| content_switcher            | `.segmented` button group             | `src/client/src/styles/app.css` (`.segmented`, `.segmented button.active`)  |
| Direction                   | AppStepper (segment)                  | `src/client/src/components/app-stepper.vue`                                 |
| dividerline_vertical        | native 1px `bg-border-light` span     | inline where used                                                           |
| header                      | AppHeader                             | `src/client/src/components/app-header.vue`                                  |
| input field                 | AppComposer                           | `src/client/src/components/app-composer.vue`                                |
| input_section               | AppStream (under-review section)      | `src/client/src/components/app-stream.vue`                                  |
| message_action              | AppMessage (inline icon button)       | `src/client/src/components/app-message.vue`                                 |
| message_attendee-view_new   | AppMessage (`fresh`)                  | `src/client/src/components/app-message.vue`                                 |
| message_like-control        | AppMessage (inline like button)       | `src/client/src/components/app-message.vue`                                 |
| moderation_Q&A_messages     | AppCard                               | `src/client/src/components/app-card.vue`                                    |
| Multiselect                 | AppMultiselect                        | `src/client/src/components/widgets/app-multiselect.vue`                     |
| new_message_close           | native icon button (`fas fa-xmark`)   | inline where used                                                           |
| new_messages                | AppStream (new-messages pill)         | `src/client/src/components/app-stream.vue`                                  |
| presenter_alert_input       | AppAlert                              | `src/client/src/components/app-alert.vue`                                   |
| progress_stepper            | AppStepper                            | `src/client/src/components/app-stepper.vue`                                 |
| question_attendee-view      | AppMessage                            | `src/client/src/components/app-message.vue`                                 |
| question_moderator-view     | AppCard                               | `src/client/src/components/app-card.vue`                                    |
| scrollbar                   | native scrollbar (`.scroll`)          | `src/client/src/styles/app.css` (`.scroll`)                                 |
| search_input                | AppEditable                           | `src/client/src/components/widgets/app-editable.vue`                        |
| select                      | AppSelect                             | `src/client/src/components/widgets/app-select.vue`                          |
| sidebar_chat                | AppSidebar                            | `src/client/src/components/app-sidebar.vue`                                 |
| Stream Content              | AppStage                              | `src/client/src/components/app-stage.vue`                                   |
| switch (unnamed toggle)     | AppSwitch                             | `src/client/src/components/widgets/app-switch.vue`                          |
| tag                         | AppTag                                | `src/client/src/components/app-tag.vue`                                     |
| tag-filter                  | AppComposer (tag group tabs)          | `src/client/src/components/app-composer.vue`                                |
| tag_interactive             | AppTag (`interactive`)                | `src/client/src/components/app-tag.vue`                                     |
| tags                        | AppTags                               | `src/client/src/components/app-tags.vue`                                    |
| text-input                  | AppEditable                           | `src/client/src/components/widgets/app-editable.vue`                        |
| text-input-field            | AppEditable (`multiline`)             | `src/client/src/components/widgets/app-editable.vue`                        |
| Track-switcher              | AppStage (channel selection)          | `src/client/src/components/app-stage.vue`                                   |
| track_switcher_item         | AppStage (channel button with count)  | `src/client/src/components/app-stage.vue`                                   |
