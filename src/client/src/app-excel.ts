/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import ExcelJS                       from "exceljs"
import { API }                       from "broadcast-common"

/*  the accepted header names of the columns of the sheet of the Event
    Registration System (SPEC-SP registration-exchange), compared case-insensitively  */
const headers = {
    email:     [ "email", "e-mail", "mail" ],
    firstname: [ "firstname", "first name", "vorname" ],
    lastname:  [ "lastname", "last name", "nachname" ],
    url:       [ "url" ]
}

/*  a sheet of the Event Registration System with the attendees it lists  */
export type AttendeeSheet = {
    workbook:  ExcelJS.Workbook
    attendees: API.Attendee[]
}

/*  internal helper: the column number of the first header matching a name  */
const columnOf = (sheet: ExcelJS.Worksheet, names: string[]): number | undefined => {
    let column: number | undefined
    sheet.getRow(1).eachCell((cell, n) => {
        if (column === undefined && names.includes(cell.text.trim().toLowerCase()))
            column = n
    })
    return column
}

/*  read the attendees of the first worksheet of an uploaded sheet of the
    Event Registration System, whose first row names its columns  */
export const readAttendees = async (file: File): Promise<AttendeeSheet> => {
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(await file.arrayBuffer())
    const sheet = workbook.worksheets[0]
    if (sheet === undefined)
        throw new Error("the sheet contains no worksheet")
    const email = columnOf(sheet, headers.email)
    if (email === undefined)
        throw new Error("the sheet contains no \"email\" column")
    const firstname = columnOf(sheet, headers.firstname)
    const lastname  = columnOf(sheet, headers.lastname)
    const attendees: API.Attendee[] = []
    sheet.eachRow((row, n) => {
        const address = row.getCell(email).text.trim()
        if (n === 1 || address === "")
            return
        attendees.push({
            email: address,
            ...(firstname === undefined ? {} : { firstname: row.getCell(firstname).text.trim() }),
            ...(lastname  === undefined ? {} : { lastname:  row.getCell(lastname).text.trim() })
        })
    })
    return { workbook, attendees }
}

/*  fill the URL column of an uploaded sheet with the personal access URLs,
    adding the column if missing, for handing it back to the Event
    Registration System (SPEC-FR registration-export)  */
export const writeAccess = async (sheet: AttendeeSheet, access: API.Access[], base: string): Promise<Blob> => {
    const worksheet = sheet.workbook.worksheets[0]
    const email     = columnOf(worksheet, headers.email)!
    let url         = columnOf(worksheet, headers.url)
    if (url === undefined) {
        url = worksheet.getRow(1).cellCount + 1
        worksheet.getRow(1).getCell(url).value = "url"
    }
    const urlOf = new Map(access.map((entry) => [ entry.email, `${base}${entry.url}` ]))
    worksheet.eachRow((row, n) => {
        if (n > 1)
            row.getCell(url).value = urlOf.get(API.normalizeEmail(row.getCell(email).text)) ?? ""
    })
    const buffer = await sheet.workbook.xlsx.writeBuffer()
    return new Blob([ buffer ], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
}

/*  write the exported attendee inputs of a finished event into a sheet
    (SPEC-FR export-inputs), one row per message with its original text and
    its translations  */
export const writeMessages = async (messages: API.MessageExport[]): Promise<Blob> => {
    const workbook  = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet("messages")
    worksheet.columns = [
        { header: "timestamp",   key: "timestamp",   width: 24 },
        { header: "type",        key: "type",        width: 10 },
        { header: "state",       key: "state",       width: 10 },
        { header: "likes",       key: "likes",       width: 8  },
        { header: "sender",      key: "sender",      width: 16 },
        { header: "language",    key: "language",    width: 10 },
        { header: "text",        key: "text",        width: 80 },
        { header: "translation", key: "translation", width: 80 }
    ]
    for (const message of messages) {
        const original    = message.texts.find((t) => t.language === message.originalLanguage)
        const translation = message.texts.filter((t) => t.language !== message.originalLanguage)
        worksheet.addRow({
            timestamp:   message.timestamp,
            type:        message.type,
            state:       message.state,
            likes:       message.likes,
            sender:      message.senderName,
            language:    message.originalLanguage,
            text:        original?.text ?? "",
            translation: translation.map((t) => `${t.language}: ${t.text}`).join("\n")
        })
    }
    const buffer = await workbook.xlsx.writeBuffer()
    return new Blob([ buffer ], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
}

/*  offer a blob for download under a file name  */
export const download = (blob: Blob, filename: string): void => {
    const url    = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href     = url
    anchor.download = filename
    anchor.click()
    setTimeout(() => { URL.revokeObjectURL(url) }, 1000)
}

