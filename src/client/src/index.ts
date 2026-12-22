/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

/*  external dependencies  */
import * as Vue from "vue"
import               "typopro-web/web/TypoPRO-SourceSansPro/TypoPRO-SourceSansPro-Regular.css"
import               "typopro-web/web/TypoPRO-SourceSansPro/TypoPRO-SourceSansPro-RegularIt.css"
import               "typopro-web/web/TypoPRO-SourceSansPro/TypoPRO-SourceSansPro-Semibold.css"
import               "typopro-web/web/TypoPRO-SourceSansPro/TypoPRO-SourceSansPro-SemiboldIt.css"
import               "typopro-web/web/TypoPRO-SourceSansPro/TypoPRO-SourceSansPro-Bold.css"
import               "typopro-web/web/TypoPRO-SourceSansPro/TypoPRO-SourceSansPro-BoldIt.css"
import               "@fortawesome/fontawesome-free/js/all.min.js"
import               "@fortawesome/fontawesome-free/css/all.min.css"
import VueTippy from "vue-tippy"
import               "tippy.js/dist/tippy.css"

/*  internal dependencies  */
import App      from "./app.vue"
import { i18n } from "./app-i18n.js"
import { init } from "./app-store.js"
import               "./styles/app.css"

document.addEventListener("DOMContentLoaded", (ev: Event) => {
    (async () => {
        const app = Vue.createApp(App)
        app.use(i18n)
        app.use(VueTippy, { directive: "tippy", defaultProps: { placement: "top", delay: [ 300, 0 ] } })
        app.mount("#app")
        await init()
    })().catch((err) => {
        console.error(`app: ERROR: top-level: ${err}`)
    })
})
