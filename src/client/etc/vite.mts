/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import * as Vite         from "vite"
import VuePlugin         from "@vitejs/plugin-vue"
import TailwindPlugin    from "@tailwindcss/vite"
import { nodePolyfills } from "vite-plugin-node-polyfills"
import SvgLoader         from "vite-svg-loader"
import { fileURLToPath } from "node:url"
import fs                from "node:fs"
import path              from "node:path"

/*  resolve the polyfill shims to absolute paths, as npm may nest the plugin (next to Vite)
    under "src/client/node_modules", where dependencies in "node_modules" cannot resolve it  */
const shim = (name: string) =>
    fileURLToPath(import.meta.resolve(`vite-plugin-node-polyfills/shims/${name}`))
const shimRe = /^vite-plugin-node-polyfills\/shims\/(buffer|global|process)\/?$/

/*  rewrite the bare polyfill shim targets of an alias set (in object or array form)
    to absolute paths, as the dependency optimizer (Rolldown) resolves them on its own  */
const absolutize = (alias: unknown) => {
    const fix = (value: unknown) => {
        const m = typeof value === "string" ? value.match(shimRe) : null
        return m ? shim(m[1]) : value
    }
    if (Array.isArray(alias)) {
        for (const entry of alias as Array<Record<string, unknown>>)
            entry.replacement = fix(entry.replacement)
    }
    else if (typeof alias === "object" && alias !== null) {
        const map = alias as Record<string, unknown>
        for (const key of Object.keys(map))
            map[key] = fix(map[key])
    }
}

/*  skip writing the output files whose content did not change, so a
    rebuild in watch mode keeps their timestamps and the server delivering
    them refreshes only the changed ones, where a chunk on disk carries the
    source map reference its output appends only on writing  */
const skipUnchanged: Vite.Plugin = {
    name:    "skip-unchanged-output",
    apply:   "build",
    enforce: "post",
    generateBundle: {
        /*  run after the plugins emitting the HTML and CSS files  */
        order: "post",
        handler (options, bundle) {
            if (options.dir === undefined)
                return
            for (const [ fileName, output ] of Object.entries(bundle)) {
                const file = path.join(options.dir, fileName)
                if (!fs.existsSync(file))
                    continue
                const next    = output.type === "chunk" ? output.code : output.source
                const current = fs.readFileSync(file)
                const strip   = (code: string) => code.replace(/\n?\/\/# sourceMappingURL=\S+\s*$/, "")
                if (typeof next === "string" ?
                    strip(current.toString("utf8")) === strip(next) :
                    Buffer.from(next).equals(current))
                    Reflect.deleteProperty(bundle, fileName)
            }
        }
    }
}

export default Vite.defineConfig(({ command, mode }) => ({
    logLevel: "info",
    base: "",
    root: "src",
    plugins: [
        VuePlugin(),
        TailwindPlugin(),
        SvgLoader(),
        skipUnchanged,
        nodePolyfills({
            include: [ "events", "stream", "path", "fs", "os", "buffer" ],
            globals: { Buffer: true, process: true }
        }),
        {
            name:    "node-polyfills-shims",
            enforce: "pre",
            resolveId (id: string) {
                const m = id.match(shimRe)
                return m ? shim(m[1]) : null
            },
            config: {
                order: "post",
                handler (config) {
                    absolutize(config.resolve?.alias)
                    absolutize(config.optimizeDeps?.rolldownOptions?.resolve?.alias)
                }
            }
        }
    ],
    dev: {
        sourcemap: {
            js:  true,
            css: mode === "development"
        }
    },
    server: {
        proxy: {
            "/api": {
                target:       "http://127.0.0.1:12346",
                ws:           true,
                changeOrigin: true
            }
        }
    },
    build: {
        target:                 "es2022",
        outDir:                 "../dst",
        assetsDir:              "",
        emptyOutDir:            (mode === "production"),
        chunkSizeWarningLimit:  8000,
        assetsInlineLimit:      0,
        sourcemap:              (mode === "development"),
        minify:                 (mode === "production"),
        reportCompressedSize:   false,
        rollupOptions: {
            input: "index.html",
            output: {
                entryFileNames: "[name].js",
                chunkFileNames: "[name].js",
                assetFileNames: (assetInfo) => {
                    let spec = "[name].[ext]"
                    if (assetInfo.names[0].match(/\.(?:ttf|woff2?|eot)$/))
                        spec = `app-font-${assetInfo.names[0]}`
                    return spec
                }
            },
            onwarn: (entry, next) => {
                if (entry.message.match(/node_modules.+Use of eval in/))
                    return
                else
                    return next(entry)
            }
        }
    }
}))
