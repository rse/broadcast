/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import { generateText, type LanguageModel } from "ai"
import { createOllama }              from "ai-sdk-ollama"
import Log                           from "./app-log.js"

/*  the names of the supported languages, as the LLM prompt needs them  */
const languageNames: Record<string, string> = {
    de: "German",
    en: "English"
}

/*  the timeout (in milliseconds) of a single translation  */
const translateTimeout = 30 * 1000

/*  the translation module (SPEC-FV translation): translates a message text
    into another supported language via the external LLM (SPEC-CV llm)
    accessed through the AI SDK (SPEC-TS ai-connectivity). Without a
    configured LLM it is disabled, so messages stay in their original
    language (SPEC-SP translation-service).  */
export default class Translate {
    private model: LanguageModel | null = null

    constructor (
        private log:   Log,
        url:           string,
        model:         string
    ) {
        if (url !== "")
            this.model = createOllama({ baseURL: url })(model)
    }

    /*  whether translations are available at all  */
    enabled (): boolean {
        return this.model !== null
    }

    /*  translate a text from one supported language into another one  */
    async translate (text: string, from: string, to: string): Promise<string> {
        if (this.model === null)
            throw new Error("translation is not configured")
        const source = languageNames[from]
        const target = languageNames[to]
        if (source === undefined || target === undefined)
            throw new Error(`unsupported translation from "${from}" to "${to}"`)
        const result = await generateText({
            model:        this.model,
            instructions: `Translate the user's chat message from ${source} into ${target}. ` +
                "Preserve its meaning, tone, emojis, and formatting. " +
                "Answer with the translated message only, without any explanation.",
            prompt:       text,
            abortSignal:  AbortSignal.timeout(translateTimeout)
        })
        this.log.write("debug", `translated message text from ${from} to ${to}`)
        return result.text.trim()
    }
}

