/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import { detect }                    from "tinyld"
import { franc }                     from "franc"
import lande                         from "lande"
import analyze                       from "multilang-sentiment"
import { API }                       from "broadcast-common"

/*  the sentiment score below which a text is improper (SPEC-DR
    sentiment-threshold), the same threshold the server applies  */
export const sentimentThreshold = -0.1

/*  the ISO 639-3 codes of the supported languages, as franc and lande name them  */
const iso3: Record<API.Language, string> = { de: "deu", en: "eng" }

/*  identify the language of a text among the supported languages by the
    majority of three independent detectors (SPEC-TS client-langid), falling
    back to a given language for a text too short to decide  */
export const language = (text: string, fallback: API.Language): API.Language => {
    const votes: string[] = [
        detect(text, { only: [ ...API.languages ] }),
        franc(text, { only: Object.values(iso3), minLength: 3 }),
        lande(text).find(([ code ]) => Object.values(iso3).includes(code))?.[0] ?? ""
    ]
    const count = (lang: API.Language) =>
        votes.filter((vote) => vote === lang || vote === iso3[lang]).length
    const best = API.languages.toSorted((a, b) => count(b) - count(a))[0]
    return count(best) >= 2 ? best : fallback
}

/*  the client-side sentiment score of a text (SPEC-FR client-sentiment):
    the mean AFINN valence of its tokens within [ -5, +5 ], normalized onto
    [ -1, +1 ] like the server-side score  */
export const sentiment = (text: string, lang: API.Language): number => {
    const result = analyze(text, lang)
    if (result.tokens.length === 0)
        return 0
    return Math.max(-1, Math.min(1, result.score / result.tokens.length / 5))
}

