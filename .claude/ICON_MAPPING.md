Icon Mapping
============

Source: Figma icon set "Font Awesome" -> target: `@fortawesome/fontawesome-free` 7.3.1

| Figma icon (main component) | Icon class                 |
| --------------------------- | -------------------------- |
| AI-label                    | vector asset               |
| Arrow--down                 | `fas fa-arrow-down`        |
| Arrow--up                   | `fas fa-arrow-up`          |
| Chat                        | `far fa-message`           |
| Checkmark                   | `fas fa-check`             |
| Chevron--down               | `fas fa-chevron-down`      |
| Chevron--left               | `fas fa-chevron-left`      |
| Close                       | `fas fa-xmark`             |
| Database--enterprisedb      | language code text         |
| Edit                        | `fas fa-pen`               |
| Face--satisfied             | `far fa-face-smile`        |
| icon                        | `fas fa-chevron-down`      |
| icon (calendar)             | `far fa-calendar`          |
| Information                 | `fas fa-circle-info`       |
| Lifesaver                   | `far fa-life-ring`         |
| Light--filled               | `fas fa-sun`               |
| Moon                        | `far fa-moon`              |
| Overflow-menu--vertical     | `fas fa-ellipsis-vertical` |
| Question-answering          | `far fa-comments`          |
| Quotes                      | `fas fa-quote-left`        |
| Reply                       | `fas fa-reply`             |
| Search                      | `fas fa-magnifying-glass`  |
| Send--filled                | `fas fa-paper-plane`       |
| Thumbs-up                   | `far fa-thumbs-up`         |
| Thumbs-up--filled           | `fas fa-thumbs-up`         |
| Touch--1                    | `far fa-hand-pointer`      |
| User                        | `far fa-user`              |
| View                        | `far fa-eye`               |

Notes:

-   `icon`: the 16px chevron-down of the Figma `select` component; its main component name is not exposed, so the instance layer name is the key.
-   `Chevron--left` and `icon`: Font Awesome Free offers only the solid style, so the stroke is bolder than in Figma (chosen by the user over `fa-angle-*`).
-   `Light--filled`: the light-theme sun, mapped to the solid style because of its filled center.
-   `icon (calendar)`: the 16px calendar of the date field of the Figma `select` component; it shares the layer name `icon` with the chevron, so the glyph qualifies the key.
-   `Information`: Font Awesome Free offers `circle-info` only in the solid style, while Figma shows an outline.
-   `AI-label`: the "AI" box of the sentiment badge has no Font Awesome glyph; it is kept as three vector assets, one per sentiment band color (`app-ai-safe.svg`, `app-ai-iffy.svg`, `app-ai-risk.svg`).
-   `Overflow-menu--vertical`, `Close`, `Edit`, `Face--satisfied`, `Send--filled`, `Reply`: chosen by the user to match the glyphs already used by the message, composer, and stream components.
-   `Search`, `Checkmark`, `Quotes`, `Reply`, `Arrow--up`, `Arrow--down`: Font Awesome Free offers only the solid style, so the stroke is bolder than the Figma outline.
-   `Database--enterprisedb`: its glyph shows the letters "En", i.e. the original language of a message; chosen by the user to stay the dynamic language code text (`EN`, `DE`, ...) instead of an icon.
-   `Touch--1`, `Question-answering`, `Chat`, `Lifesaver`: the icons of the attendee sidebar tabs (app, Q&A, chat, support), chosen by the user.
