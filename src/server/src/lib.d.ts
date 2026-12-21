/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

/*  the type declaration of the untyped "multilang-sentiment" package,
    confined to the part the server uses  */
declare module "multilang-sentiment" {
    type Result = {
        score:       number
        comparative: number
        tokens:      unknown[]
    }
    function sentiment (phrase: string, lang?: string): Result
    export default sentiment
}

