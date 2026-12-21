/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import { ofetch }                    from "ofetch"
import Log                           from "./app-log.js"

/*  the response of a GraphQL API  */
type GraphQLResponse = {
    data?:   unknown
    errors?: { message: string }[]
}

/*  the client of the email gateway (SPEC-CV email), which hands a mail over
    to the external GraphQL mail-sending API (SPEC-TS http-client) by the
    configured mutation with the variables "to", "subject", and "text". Without
    a configured gateway, the mail is written to the log instead, so a
    development setup can log in without any gateway.  */
export default class Mail {
    constructor (
        private log:      Log,
        private url:      string,
        private token:    string,
        private mutation: string
    ) {}

    /*  send a plain-text mail  */
    async send (to: string, subject: string, text: string): Promise<void> {
        /*  fall back to the log without a configured gateway  */
        if (this.url === "") {
            this.log.write("info", `mail (no gateway configured): to: ${to}, subject: ${subject}, text: ${text}`)
            return
        }

        /*  hand the mail over to the gateway  */
        const response = await ofetch<GraphQLResponse>(this.url, {
            method:  "POST",
            headers: this.token === "" ? {} : { Authorization: `Bearer ${this.token}` },
            body:    { query: this.mutation, variables: { to, subject, text } },
            timeout: 10 * 1000
        })
        if (response.errors !== undefined && response.errors.length > 0)
            throw new Error(`email gateway refused mail: ${response.errors.map((e) => e.message).join("; ")}`)
        this.log.write("info", `mail sent to ${to}`)
    }
}

