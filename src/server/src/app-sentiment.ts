/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import analyze                       from "multilang-sentiment"

/*  the server-side sentiment analysis (SPEC-FR server-sentiment): the mean
    AFINN valence of the tokens of a text within [ -5, +5 ], normalized onto
    the [ -1, +1 ] range of SPEC-DM Message.sentimentScore (the library's
    own "comparative" score adds an unbounded ratio term and is unusable)  */
export const sentiment = (text: string, language: string): number => {
    const result = analyze(text, language)
    if (result.tokens.length === 0)
        return 0
    return Math.max(-1, Math.min(1, result.score / result.tokens.length / 5))
}

