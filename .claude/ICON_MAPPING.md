Icon Mapping
============

Source: Figma icon set "Font Awesome" -> target: `@fortawesome/fontawesome-free` 7.3.1

| Figma icon (main component) | Icon class                |
| --------------------------- | ------------------------- |
| Chevron--left               | `fas fa-chevron-left`     |
| icon                        | `fas fa-chevron-down`     |
| icon (calendar)             | `far fa-calendar`         |
| Information                 | `fas fa-circle-info`      |
| Light--filled               | `fas fa-sun`              |
| Moon                        | `far fa-moon`             |
| User                        | `far fa-user`             |

Notes:

-   `icon`: the 16px chevron-down of the Figma `select` component; its main component name is not exposed, so the instance layer name is the key.
-   `Chevron--left` and `icon`: Font Awesome Free offers only the solid style, so the stroke is bolder than in Figma (chosen by the user over `fa-angle-*`).
-   `Light--filled`: the light-theme sun, mapped to the solid style because of its filled center.
-   `icon (calendar)`: the 16px calendar of the date field of the Figma `select` component; it shares the layer name `icon` with the chevron, so the glyph qualifies the key.
-   `Information`: Font Awesome Free offers `circle-info` only in the solid style, while Figma shows an outline.
