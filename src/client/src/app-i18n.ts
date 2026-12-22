/*
**  Broadcast - Live Event Video Broadcasting Portal
**  Copyright (c) 2025-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**  Licensed under GPL 3.0 <https://spdx.org/licenses/GPL-3.0-only>
*/

import { createI18n }                from "vue-i18n"

/*  the English texts of the user interface (SPEC-LC language conventions:
    plain, calm, and neutral wording, the user addressed directly)  */
const en = {
    app: {
        offline: "The live connection is interrupted. Reconnecting…"
    },
    common: {
        add:      "Add",
        calendar: "Open calendar",
        cancel:   "Cancel",
        confirm:  "Really?",
        delete:   "Delete",
        reset:    "Reset",
        save:     "Save"
    },
    header: {
        back:     "Back to the events",
        view:     "View",
        language: "Language",
        theme:    "Theme",
        dark:     "Dark theme",
        light:    "Light theme",
        user:     "Account",
        logout:   "Log out"
    },
    view: {
        "attendee":          "Attendee",
        "moderator":         "Moderator",
        "moderator-chat":    "Moderator Chat",
        "moderator-qa":      "Moderator Q&A",
        "moderator-support": "Moderator Support",
        "presenter":         "Presenter",
        "manager":           "Manager",
        "administrator":     "Administrator"
    },
    state: {
        planning:  "planning",
        published: "published",
        running:   "running",
        finished:  "finished",
        pending:   "pending",
        accepted:  "accepted",
        rejected:  "rejected",
        forwarded: "forwarded",
        answered:  "answered",
        suspended: "suspended"
    },
    error: {
        notAuthorized:   "This email address has no access to this event.",
        invalidToken:    "This token is not valid or was already used.",
        expiredToken:    "This token has expired. Please request a new one.",
        consentRequired: "Please accept the login information first.",
        sessionClosed:   "Your session has ended. Please log in again.",
        conflict:        "Somebody else changed this in the meantime. Please check and try again.",
        notConfigured:   "Please activate a resource of at least one channel before publishing.",
        sendDenied:      "Sending is not possible right now.",
        denied:          "This action is not permitted.",
        timeout:         "The server did not respond in time. Please try again.",
        internal:        "The server ran into an internal problem. Please try again later."
    },
    notice: {
        eventFinished:     "The event has finished. Thank you for taking part.",
        sessionClosed:     "You logged in on another device, so this session has ended.",
        improperPrevented: "Your message reads as improper and was not sent. Please rephrase it.",
        improperWarning:   "Your message may read as improper to others.",
        throttled:         "You are sending very quickly. Please wait a moment."
    },
    login: {
        planning: "This event has not started yet.",
        finished: "This event has finished.",
        email:    "Your email address",
        request:  "Send token",
        sent:     "A token was sent to {email}.",
        token:    "Token",
        consent:  "I accept the information above.",
        other:    "Use another email address",
        enter:    "Enter",
        watch:    "Watch without login"
    },
    overview: {
        hint:     "Open an event by its personal access link. The administrator signs in here.",
        admin:    "Administrator",
        username: "Username",
        password: "Password",
        signin:   "Sign in",
        events:   "Events",
        none:     "There are no events yet.",
        open:     "Open",
        import:   "Import an event (YAML)",
        create:   "Create an Event",
        basics:   "Basics",
        date:     "Date",
        from:     "From",
        to:       "To",
        type:     "Event Type",
        summary:  "A {profile} for up to {audience} attendees.",
        period:   "The end has to lie after the begin.",
        submit:   "Create Event"
    },
    profile: {
        conference: "Conference",
        townhall:   "Town Hall",
        event:      "Event",
        meeting:    "Meeting",
        lecture:    "Lecture"
    },
    moderation: {
        moderated:   "moderated",
        unmoderated: "unmoderated",
        mixed:       "mixed"
    },
    stage: {
        begin:    "Begin",
        end:      "End",
        nostream: "No stream is live right now."
    },
    tab: {
        qa:      "Q&A",
        app:     "Hudspad",
        chat:    "Chat",
        support: "Support"
    },
    filter: {
        all:       "All",
        forwarded: "Forwarded",
        answered:    "Answered",
        mine:        "Mine only",
        myQuestions: "My questions"
    },
    attendee: {
        consent: "I accept the information above.",
        info:    "Rules of interaction",
        enter:   "Take part",
        closed:  "Contributions are possible while the event is running."
    },
    stream: {
        empty:  "Nothing here yet.",
        review:          "under review",
        unread:          "{count} new message | {count} new messages",
        unreadQuestions: "{count} new question | {count} new questions",
        new:             "new",
        dismiss:         "Dismiss"
    },
    message: {
        you:        "You",
        pending:    "pending…",
        original:   "original language",
        like:       "Like",
        reply:      "Reply",
        actions:    "Actions",
        edit:       "Edit",
        delete:     "Delete",
        deleted:    "This message was deleted.",
        translated: "translated from {lang}:",
        edited:     "(edited)",
        editing:    "Edit message",
        source:     "Original language {lang}:"
    },
    composer: {
        tags:      "Tags",
        question:  "Ask a question…",
        message:   "Write a message…",
        replying:  "Replying to {name}",
        anonymous: "Send anonymously",
        sender:    "Sender name",
        emoji:     "Emoji",
        send:      "Send"
    },
    board: {
        alert:    "Presenter Alert",
        raise:    "Raise",
        clear:    "Clear",
        appAdmin: "Administer {title}",
        video:    "Video",
        filter:   "Order and filter",
        order:    "Order",
        tags:     "Tags",
        sort: {
            newest: "Newest",
            oldest: "Oldest",
            likes:  "Likes"
        }
    },
    alert: {
        raised:   "raised",
        unraised: "clear",
        text:     "Message to the presenter",
        erase:    "Erase the message",
        toggle:   "Show the message to the presenter"
    },
    support: {
        search:     "Search attendee",
        name:       "type name",
        unanswered: "unanswered",
        answered:   "answered",
        none:       "There are no support conversations.",
        unread:     "{count} unanswered message | {count} unanswered messages"
    },
    lane: {
        rejected:  "Rejected",
        pending:   "Pending",
        accepted:  "Accepted",
        suspended: "Suspended",
        forwarded: "Forwarded",
        answered:  "Answered",
        support:   "Support"
    },
    card: {
        sentiment:  "Sentiment score {score}",
        safe:       "safe",
        iffy:       "iffy",
        risk:       "risk",
        tags:       "Tags",
        annotation: "Hint for the presenter",
        note:       "Add note",
        status:     "Change status",
        quote:      "Show the whole quote",
        accept:     "Accept",
        reject:     "Reject",
        forward:    "Forward",
        support:    "To Support",
        up:         "Move up",
        down:       "Move down",
        answer:     "Answered",
        suspend:    "Suspend"
    },
    presenter: {
        acknowledge: "Acknowledge",
        questions:   "Questions",
        none:        "No questions are forwarded right now.",
        settled:     "Settled"
    },
    manager: {
        publish:        "Publish",
        start:          "Start",
        finish:         "Finish",
        confirmFinish:  "Really finish? This anonymizes the event.",
        delete:         "Delete Event",
        confirmDelete:  "Really delete the event?",
        url:            "Access link",
        copy:           "Copy",
        copied:         "The access link was copied.",
        saved:          "The settings were saved.",
        exportEvent:    "Export Event (YAML)",
        exportMessages: "Export Inputs (Excel)",
        tab: {
            settings:   "Settings",
            channels:   "Channels",
            agenda:     "Agenda & Tags",
            access:     "Access",
            statistics: "Statistics"
        },
        group: {
            basics:    "Basics",
            access:    "Access",
            chat:      "Chat & Support",
            questions: "Questions",
            sentiment: "Sentiment Analysis",
            app:       "Embedded App",
            data:      "Data"
        }
    },
    field: {
        title:                        "Title",
        language:                     "Language",
        begin:                        "Begin",
        end:                          "End",
        description:                  "Description",
        allowAccessAnonymous:         "Allow access without login",
        expireAuthTokenOnFirstUse:    "Token expires on first use",
        authTokenValidity:            "Login token validity (minutes)",
        loginInfoToBeAccepted:        "Login information has to be accepted",
        accessEmailPattern:           "Allowed email addresses (pattern)",
        loginInfo:                    "Login information (HTML)",
        interactionInfoToBeAccepted:  "Interaction information has to be accepted",
        interactionInfo:              "Interaction information (HTML)",
        chatEnabled:                  "Chat enabled",
        chatModerator:                "Chat moderated",
        chatAllowAnonymous:           "Anonymous chat allowed",
        chatReply:                    "Replies allowed",
        supportEnabled:               "Support enabled",
        chatName:                     "Sender name in the chat",
        chatThrottling:               "Chat messages per minute",
        questionsEnabled:             "Questions enabled",
        questionsModerator:           "Questions moderated",
        questionsAllowAnonymous:      "Anonymous questions allowed",
        questionsPrivate:             "Questions private",
        questionsName:                "Sender name of the questions",
        questionsThrottling:          "Questions per minute",
        sentimentSenderAnalysis:      "Check the sender's wording",
        sentimentSenderAutoPrevent:   "Prevent improper wording",
        sentimentModeratorAnalysis:   "Pre-assess for the moderators",
        sentimentModeratorAutoAccept: "Accept positive inputs automatically",
        sentimentModeratorAutoReject: "Reject negative inputs automatically",
        appEnabled:                   "Embedded app enabled",
        appTitle:                     "Title of the app",
        appURL:                       "Link of the app",
        appAdminURL:                  "Administration link of the app"
    },
    nameDisplay: {
        full:      "full name",
        firstname: "first name",
        anonymous: "anonymous"
    },
    validation: {
        required: "Please fill in this field.",
        period:   "The end has to lie after the begin.",
        positive: "Please enter a whole number of one or more.",
        pattern:  "This is not a valid pattern.",
        url:      "Please enter a link starting with http:// or https://."
    },
    channels: {
        name:        "New channel",
        active:      "active",
        default:     "default",
        makeDefault: "Make Default",
        resources:   "Resources",
        noResources: "This channel has no resources yet.",
        incomplete:  "parameters missing",
        playable:    "playable",
        switch:      "Switch to",
        switched:    "The switch was pushed to all attendees.",
        provider:    "Streaming provider",
        addResource: "Add Resource"
    },
    agenda: {
        title: "Agenda",
        none:  "The agenda is empty.",
        text:  "New agenda point"
    },
    tags: {
        title:         "Question Tags",
        none:          "There are no tags yet.",
        text:          "Tag",
        group:         "Group",
        moderatorOnly: "moderators only"
    },
    access: {
        import:     "Registration Sheet",
        importHint: "Upload the Excel sheet of the registration with the columns email, firstname, and lastname.",
        summary:    "{created} attendees added, {existing} already known. Their tokens were issued.",
        download:   "Download sheet with access links",
        users:      "Access List",
        search:     "Search…",
        email:      "Email",
        firstname:  "First name",
        lastname:   "Last name",
        roles:      "Roles",
        more:       "{count} more, please narrow the search."
    },
    role: {
        Attendee:  "Attendee",
        Moderator: "Moderator",
        Presenter: "Presenter",
        Manager:   "Manager"
    },
    stats: {
        taken:       "Snapshot of {time}",
        refresh:     "Refresh",
        none:        "No statistics yet.",
        curve:       "Attendees over time",
        table:       "Show as table",
        time:        "Time",
        sessions:    "Sessions",
        connections: "Connections",
        issued:      "Tokens issued",
        sent:        "Tokens sent",
        used:        "Tokens used",
        channels:    "Viewers per channel",
        browsers:    "Browsers",
        devices:     "Devices",
        viewports:   "Viewports",
        unknown:     "unknown"
    }
}

/*  the German texts of the user interface, in the traditional orthography  */
const de: typeof en = {
    app: {
        offline: "Die Live-Verbindung ist unterbrochen. Verbindung wird wiederhergestellt…"
    },
    common: {
        add:      "Hinzufügen",
        calendar: "Kalender öffnen",
        cancel:   "Abbrechen",
        confirm:  "Wirklich?",
        delete:   "Löschen",
        reset:    "Zurücksetzen",
        save:     "Speichern"
    },
    header: {
        back:     "Zurück zu den Veranstaltungen",
        view:     "Ansicht",
        language: "Sprache",
        theme:    "Darstellung",
        dark:     "Dunkle Darstellung",
        light:    "Helle Darstellung",
        user:     "Konto",
        logout:   "Abmelden"
    },
    view: {
        "attendee":          "Teilnehmer",
        "moderator":         "Moderator",
        "moderator-chat":    "Moderator-Chat",
        "moderator-qa":      "Moderator-Q&A",
        "moderator-support": "Moderator-Support",
        "presenter":         "Präsentator",
        "manager":           "Manager",
        "administrator":     "Administrator"
    },
    state: {
        planning:  "in Planung",
        published: "veröffentlicht",
        running:   "läuft",
        finished:  "beendet",
        pending:   "wartend",
        accepted:  "angenommen",
        rejected:  "abgelehnt",
        forwarded: "weitergeleitet",
        answered:  "beantwortet",
        suspended: "zurückgestellt"
    },
    error: {
        notAuthorized:   "Diese E-Mail-Adresse hat keinen Zugang zu dieser Veranstaltung.",
        invalidToken:    "Dieser Token ist ungültig oder wurde bereits verwendet.",
        expiredToken:    "Dieser Token ist abgelaufen. Bitte fordern Sie einen neuen an.",
        consentRequired: "Bitte akzeptieren Sie zuerst die Login-Informationen.",
        sessionClosed:   "Ihre Sitzung ist beendet. Bitte melden Sie sich erneut an.",
        conflict:        "Jemand anderes hat dies zwischenzeitlich geändert. Bitte prüfen und erneut versuchen.",
        notConfigured:   "Bitte aktivieren Sie vor dem Veröffentlichen eine Ressource in mindestens einem Kanal.",
        sendDenied:      "Senden ist gerade nicht möglich.",
        denied:          "Diese Aktion ist nicht erlaubt.",
        timeout:         "Der Server hat nicht rechtzeitig geantwortet. Bitte erneut versuchen.",
        internal:        "Der Server hatte ein internes Problem. Bitte später erneut versuchen."
    },
    notice: {
        eventFinished:     "Die Veranstaltung ist beendet. Danke für Ihre Teilnahme.",
        sessionClosed:     "Sie haben sich auf einem anderen Gerät angemeldet, daher ist diese Sitzung beendet.",
        improperPrevented: "Ihre Nachricht wirkt unangemessen und wurde nicht gesendet. Bitte formulieren Sie sie um.",
        improperWarning:   "Ihre Nachricht könnte auf andere unangemessen wirken.",
        throttled:         "Sie senden sehr schnell. Bitte warten Sie einen Moment."
    },
    login: {
        planning: "Diese Veranstaltung hat noch nicht begonnen.",
        finished: "Diese Veranstaltung ist beendet.",
        email:    "Ihre E-Mail-Adresse",
        request:  "Token senden",
        sent:     "Ein Token wurde an {email} gesendet.",
        token:    "Token",
        consent:  "Ich akzeptiere die obigen Informationen.",
        other:    "Andere E-Mail-Adresse verwenden",
        enter:    "Eintreten",
        watch:    "Ohne Anmeldung zuschauen"
    },
    overview: {
        hint:     "Öffnen Sie eine Veranstaltung über ihren persönlichen Zugangslink. Der Administrator meldet sich hier an.",
        admin:    "Administrator",
        username: "Benutzername",
        password: "Paßwort",
        signin:   "Anmelden",
        events:   "Veranstaltungen",
        none:     "Es gibt noch keine Veranstaltungen.",
        open:     "Öffnen",
        import:   "Veranstaltung importieren (YAML)",
        create:   "Veranstaltung anlegen",
        basics:   "Grunddaten",
        date:     "Datum",
        from:     "Von",
        to:       "Bis",
        type:     "Veranstaltungstyp",
        summary:  "Ein(e) {profile} für bis zu {audience} Teilnehmer.",
        period:   "Das Ende muß nach dem Beginn liegen.",
        submit:   "Veranstaltung anlegen"
    },
    profile: {
        conference: "Konferenz",
        townhall:   "Town Hall",
        event:      "Event",
        meeting:    "Meeting",
        lecture:    "Vorlesung"
    },
    moderation: {
        moderated:   "moderiert",
        unmoderated: "unmoderiert",
        mixed:       "gemischt"
    },
    stage: {
        begin:    "Beginn",
        end:      "Ende",
        nostream: "Gerade ist kein Stream live."
    },
    tab: {
        qa:      "Q&A",
        app:     "Hudspad",
        chat:    "Chat",
        support: "Support"
    },
    filter: {
        all:       "Alle",
        forwarded: "Weitergeleitet",
        answered:    "Beantwortet",
        mine:        "Nur meine",
        myQuestions: "Meine Fragen"
    },
    attendee: {
        consent: "Ich akzeptiere die obigen Informationen.",
        info:    "Regeln der Interaktion",
        enter:   "Teilnehmen",
        closed:  "Beiträge sind möglich, solange die Veranstaltung läuft."
    },
    stream: {
        empty:  "Hier ist noch nichts.",
        review:          "in Prüfung",
        unread:          "{count} neue Nachricht | {count} neue Nachrichten",
        unreadQuestions: "{count} neue Frage | {count} neue Fragen",
        new:             "neu",
        dismiss:         "Ausblenden"
    },
    message: {
        you:        "Sie",
        pending:    "wartend…",
        original:   "Originalsprache",
        like:       "Gefällt mir",
        reply:      "Antworten",
        actions:    "Aktionen",
        edit:       "Bearbeiten",
        delete:     "Löschen",
        deleted:    "Diese Nachricht wurde gelöscht.",
        translated: "übersetzt aus {lang}:",
        edited:     "(bearbeitet)",
        editing:    "Nachricht bearbeiten",
        source:     "Originalsprache {lang}:"
    },
    composer: {
        tags:      "Tags",
        question:  "Eine Frage stellen…",
        message:   "Eine Nachricht schreiben…",
        replying:  "Antwort an {name}",
        anonymous: "Anonym senden",
        sender:    "Absendername",
        emoji:     "Emoji",
        send:      "Senden"
    },
    board: {
        alert:    "Hinweis an den Präsentator",
        raise:    "Anzeigen",
        clear:    "Zurücknehmen",
        appAdmin: "{title} verwalten",
        video:    "Video",
        filter:   "Ordnen und filtern",
        order:    "Reihenfolge",
        tags:     "Tags",
        sort: {
            newest: "Neueste",
            oldest: "Älteste",
            likes:  "Likes"
        }
    },
    alert: {
        raised:   "angezeigt",
        unraised: "keiner",
        text:     "Nachricht an den Präsentator",
        erase:    "Nachricht löschen",
        toggle:   "Nachricht dem Präsentator anzeigen"
    },
    support: {
        search:     "Teilnehmer suchen",
        name:       "Name eingeben",
        unanswered: "unbeantwortet",
        answered:   "beantwortet",
        none:       "Es gibt keine Support-Gespräche.",
        unread:     "{count} unbeantwortete Nachricht | {count} unbeantwortete Nachrichten"
    },
    lane: {
        rejected:  "Abgelehnt",
        pending:   "Wartend",
        accepted:  "Angenommen",
        suspended: "Zurückgestellt",
        forwarded: "Weitergeleitet",
        answered:  "Beantwortet",
        support:   "Support"
    },
    card: {
        sentiment:  "Stimmungswert {score}",
        safe:       "sicher",
        iffy:       "fraglich",
        risk:       "riskant",
        tags:       "Tags",
        annotation: "Hinweis für den Präsentator",
        note:       "Notiz hinzufügen",
        status:     "Status ändern",
        quote:      "Ganzes Zitat zeigen",
        accept:     "Annehmen",
        reject:     "Ablehnen",
        forward:    "Weiterleiten",
        support:    "Zum Support",
        up:         "Nach oben",
        down:       "Nach unten",
        answer:     "Beantwortet",
        suspend:    "Zurückstellen"
    },
    presenter: {
        acknowledge: "Bestätigen",
        questions:   "Fragen",
        none:        "Gerade sind keine Fragen weitergeleitet.",
        settled:     "Erledigt"
    },
    manager: {
        publish:        "Veröffentlichen",
        start:          "Starten",
        finish:         "Beenden",
        confirmFinish:  "Wirklich beenden? Dies anonymisiert die Veranstaltung.",
        delete:         "Veranstaltung löschen",
        confirmDelete:  "Veranstaltung wirklich löschen?",
        url:            "Zugangslink",
        copy:           "Kopieren",
        copied:         "Der Zugangslink wurde kopiert.",
        saved:          "Die Einstellungen wurden gespeichert.",
        exportEvent:    "Veranstaltung exportieren (YAML)",
        exportMessages: "Beiträge exportieren (Excel)",
        tab: {
            settings:   "Einstellungen",
            channels:   "Kanäle",
            agenda:     "Agenda & Tags",
            access:     "Zugang",
            statistics: "Statistik"
        },
        group: {
            basics:    "Grunddaten",
            access:    "Zugang",
            chat:      "Chat & Support",
            questions: "Fragen",
            sentiment: "Stimmungsanalyse",
            app:       "Eingebettete App",
            data:      "Daten"
        }
    },
    field: {
        title:                        "Titel",
        language:                     "Sprache",
        begin:                        "Beginn",
        end:                          "Ende",
        description:                  "Beschreibung",
        allowAccessAnonymous:         "Zugang ohne Anmeldung erlauben",
        expireAuthTokenOnFirstUse:    "Token verfällt bei erster Verwendung",
        authTokenValidity:            "Gültigkeit des Login-Tokens (Minuten)",
        loginInfoToBeAccepted:        "Login-Informationen müssen akzeptiert werden",
        accessEmailPattern:           "Erlaubte E-Mail-Adressen (Muster)",
        loginInfo:                    "Login-Informationen (HTML)",
        interactionInfoToBeAccepted:  "Interaktions-Informationen müssen akzeptiert werden",
        interactionInfo:              "Interaktions-Informationen (HTML)",
        chatEnabled:                  "Chat aktiviert",
        chatModerator:                "Chat moderiert",
        chatAllowAnonymous:           "Anonymer Chat erlaubt",
        chatReply:                    "Antworten erlaubt",
        supportEnabled:               "Support aktiviert",
        chatName:                     "Absendername im Chat",
        chatThrottling:               "Chat-Nachrichten pro Minute",
        questionsEnabled:             "Fragen aktiviert",
        questionsModerator:           "Fragen moderiert",
        questionsAllowAnonymous:      "Anonyme Fragen erlaubt",
        questionsPrivate:             "Fragen privat",
        questionsName:                "Absendername der Fragen",
        questionsThrottling:          "Fragen pro Minute",
        sentimentSenderAnalysis:      "Wortwahl des Absenders prüfen",
        sentimentSenderAutoPrevent:   "Unangemessene Wortwahl verhindern",
        sentimentModeratorAnalysis:   "Für die Moderatoren vorbewerten",
        sentimentModeratorAutoAccept: "Positive Beiträge automatisch annehmen",
        sentimentModeratorAutoReject: "Negative Beiträge automatisch ablehnen",
        appEnabled:                   "Eingebettete App aktiviert",
        appTitle:                     "Titel der App",
        appURL:                       "Link der App",
        appAdminURL:                  "Verwaltungslink der App"
    },
    nameDisplay: {
        full:      "voller Name",
        firstname: "Vorname",
        anonymous: "anonym"
    },
    validation: {
        required: "Bitte füllen Sie dieses Feld aus.",
        period:   "Das Ende muß nach dem Beginn liegen.",
        positive: "Bitte geben Sie eine ganze Zahl ab Eins ein.",
        pattern:  "Dies ist kein gültiges Muster.",
        url:      "Bitte geben Sie einen Link beginnend mit http:// oder https:// ein."
    },
    channels: {
        name:        "Neuer Kanal",
        active:      "aktiv",
        default:     "Vorgabe",
        makeDefault: "Als Vorgabe",
        resources:   "Ressourcen",
        noResources: "Dieser Kanal hat noch keine Ressourcen.",
        incomplete:  "Parameter fehlen",
        playable:    "abspielbar",
        switch:      "Umschalten",
        switched:    "Die Umschaltung wurde an alle Teilnehmer übertragen.",
        provider:    "Streaming-Anbieter",
        addResource: "Ressource hinzufügen"
    },
    agenda: {
        title: "Agenda",
        none:  "Die Agenda ist leer.",
        text:  "Neuer Agendapunkt"
    },
    tags: {
        title:         "Frage-Tags",
        none:          "Es gibt noch keine Tags.",
        text:          "Tag",
        group:         "Gruppe",
        moderatorOnly: "nur Moderatoren"
    },
    access: {
        import:     "Registrierungstabelle",
        importHint: "Laden Sie die Excel-Tabelle der Registrierung mit den Spalten email, firstname und lastname hoch.",
        summary:    "{created} Teilnehmer hinzugefügt, {existing} bereits bekannt. Ihre Token wurden ausgestellt.",
        download:   "Tabelle mit Zugangslinks herunterladen",
        users:      "Zugangsliste",
        search:     "Suchen…",
        email:      "E-Mail",
        firstname:  "Vorname",
        lastname:   "Nachname",
        roles:      "Rollen",
        more:       "{count} weitere, bitte grenzen Sie die Suche ein."
    },
    role: {
        Attendee:  "Teilnehmer",
        Moderator: "Moderator",
        Presenter: "Präsentator",
        Manager:   "Manager"
    },
    stats: {
        taken:       "Stand von {time}",
        refresh:     "Aktualisieren",
        none:        "Noch keine Statistik.",
        curve:       "Teilnehmer im Zeitverlauf",
        table:       "Als Tabelle zeigen",
        time:        "Zeit",
        sessions:    "Sitzungen",
        connections: "Verbindungen",
        issued:      "Token ausgestellt",
        sent:        "Token gesendet",
        used:        "Token verwendet",
        channels:    "Zuschauer je Kanal",
        browsers:    "Browser",
        devices:     "Geräte",
        viewports:   "Darstellungsflächen",
        unknown:     "unbekannt"
    }
}

/*  the internationalization of the user interface in the two languages
    of the events (SPEC-SP two-languages)  */
export const i18n = createI18n({
    legacy:          false,
    globalInjection: true,
    locale:          "en",
    fallbackLocale:  "en",
    messages:        { en, de }
})

