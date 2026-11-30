import type { Lang } from "../000-core/i18n";

export const privacyDict: Record<
  Lang,
  {
    metaTitle: string;
    metaDescription: string;
    heading: string;
    intro: string;
    whoResponsibleHeading: string;
    whoResponsible: { before: string; linkText: string; after: string; email: string };
    whatWeCollectHeading: string;
    betaSignup: string;
    developerFeedback: string;
    noAccounts: string;
    voluntary: string;
    invoiceCheckHeading: string;
    invoiceCheck: string[];
    uploadCheckHeading: string;
    uploadCheck: string[];
    whyHeading: string;
    why: { before: string; email: string; after: string };
    whereStoredHeading: string;
    whereStored: string;
    cloudflareHeading: string;
    cloudflare: string[];
    howLongHeading: string;
    howLong: string;
    serverLogsHeading: string;
    serverLogs: string;
    usageHeading: string;
    usage: string[];
    deviceHeading: string;
    device: string;
    yourRightsHeading: string;
    rightsIntro: string;
    rights: string[];
    automated: string;
    exerciseRights: { before: string; email: string; after: string };
  }
> = {
  de: {
    metaTitle: "Datenschutz — openinvoicexml",
    metaDescription:
      "Datenschutzhinweise für openinvoicexml: Beta-Anmeldung, Entwickler-Feedback und die optionale Rechnungsprüfung gemäß Art. 13 DSGVO.",
    heading: "Datenschutzhinweis",
    intro:
      "Diese Seite erklärt, was mit deinen Daten passiert, wenn du die Seite nutzt, dich zum openinvoicexml Beta-Programm oder über das Entwickler-Feedback-Formular anmeldest oder eine Rechnung prüfen lässt, gemäß Art. 13 DSGVO.",
    whoResponsibleHeading: "Wer verantwortlich ist",
    whoResponsible: {
      before:
        "Die vollständige rechtliche Identität und Anschrift des Verantwortlichen findest du im ",
      linkText: "Impressum",
      after: ". Kontakt für alles, was diesen Hinweis betrifft:",
      email: "contact@openinvoicexml.com",
    },
    whatWeCollectHeading: "Was wir erheben",
    betaSignup:
      "Anmeldung zum Beta-Programm: dein Name oder Unternehmensname, deine E-Mail-Adresse und was am besten auf dich zutrifft (Freiberufler:in, kleines Unternehmen, NGO, Steuerberater:in oder Sonstiges) — diese Angaben sind erforderlich. Optional: eine Nachricht an uns und ob du benachrichtigt werden möchtest, sobald die Beta verfügbar ist. Bei „Sonstiges“ speichern wir außerdem deinen kurzen Freitext, dazu den Zeitpunkt der Anmeldung und deine Einwilligung.",
    developerFeedback:
      "Entwickler-Feedback-Formular: dein Name oder Unternehmensname, deine E-Mail-Adresse und deine Rolle — diese Angaben sind erforderlich. Optional: was du bauen möchtest und ob du kontaktiert werden möchtest, sobald diese Funktionen verfügbar sind. Bei „Sonstiges“ speichern wir außerdem deinen kurzen Freitext, dazu den Zeitpunkt der Absendung und deine Einwilligung.",
    noAccounts:
      "Das sind die Daten, die wir dauerhaft in unserer Datenbank speichern. Es gibt keine Benutzerkonten oder Logins. Zusätzlich entstehen technische Server-Protokolle und Nutzungszähler (siehe unten). Rechnungsinhalte speichern wir nicht: Rechnungen, die du mit openinvoicexml erstellst, werden in deinem Browser erzeugt und bleiben auf deinem eigenen Gerät. Nur wenn du die optionale Prüfung nutzt (nächste Abschnitte), wird eine Rechnung kurz an unseren Server gesendet und dort nicht gespeichert. Auf deinem Gerät speichert die Seite nur Einstellungen (siehe „Daten auf deinem Gerät“).",
    voluntary:
      "Die Angabe dieser Daten ist freiwillig; ohne sie können wir dich aber nicht benachrichtigen oder kontaktieren.",
    invoiceCheckHeading: "Optionale Prüfung einer Rechnung (KoSIT und Mustang)",
    invoiceCheck: [
      "Wenn du beim Erstellen einer Rechnung „Rechnung zusätzlich mit den offiziellen Prüfprogrammen prüfen“ auswählst (oder danach „jetzt prüfen“ klickst), sendet dein Browser die erzeugte XML-Datei an unseren Validierungsserver. Ohne diese Auswahl wird nichts gesendet.",
      "Gesendet wird die vollständige Rechnung, so wie du sie herunterlädst. Sie enthält die Angaben aus dem Formular, also in der Regel Namen, Anschriften, E-Mail-Adressen und USt-IdNr. von dir und deinem Kunden, Telefonnummer und Ansprechpartner, Bankverbindung, Rechnungspositionen und Beträge. Der Dateiname wird nicht übertragen.",
      "Zweck: die Rechnung mit den Prüfprogrammen KoSIT und Mustang zu prüfen und dir das Ergebnis anzuzeigen. Rechtsgrundlage ist die Durchführung der von dir angeforderten Prüfung (Art. 6 Abs. 1 lit. b DSGVO).",
      "Speicherdauer: nur für die Dauer der Prüfung (meist unter einer Minute). Die Rechnung wird ausschließlich im Arbeitsspeicher und in einem temporären Speicherbereich im Arbeitsspeicher des Servers verarbeitet, nicht absichtlich dauerhaft gespeichert (tmpfs) und unmittelbar danach gelöscht, auch bei Fehlern oder Zeitüberschreitungen. Rechnungsinhalte, Prüfmeldungen und Ergebnisse werden nicht protokolliert und nicht gespeichert. Die Prüfprogramme laufen auf demselben Server in Nürnberg (AlphaVPS), ohne Internetzugang. Außer dass sie auf dem Weg zu unserem Server Cloudflare passieren (siehe „Cloudflare“), werden die Daten an niemanden weitergegeben.",
      "In den Server-Protokollen (siehe unten) erscheinen für eine Prüfung deine IP-Adresse, die Uhrzeit, die Adresse /api/validate und ein kurzer Status wie „geprüft“ oder „abgelehnt“, nie der Inhalt der Rechnung.",
    ],
    uploadCheckHeading: "Prüfung einer bestehenden Rechnungsdatei (Seite „Rechnung prüfen“)",
    uploadCheck: [
      "Wenn du auf der Seite „Rechnung prüfen“ eine Datei auswählst, wird sie zunächst nur in deinem Browser gelesen. Erst wenn du auf „Prüfen“ klickst, wird die Datei (XML oder PDF) unverändert an unseren Validierungsserver gesendet und mit KoSIT, Mustang und veraPDF geprüft. Der Dateiname wird nicht übertragen.",
      "Eine Rechnungsdatei enthält in der Regel personenbezogene Daten beider Seiten, zum Beispiel Namen, Anschriften, USt-IdNr., Kontaktdaten und Bankverbindungen von Rechnungssteller und Rechnungsempfänger, auch wenn die Rechnung nicht von dir stammt. Bitte lade nur Dateien hoch, die du zu diesem Zweck verwenden darfst.",
      "Zweck ist ausschließlich die von dir angeforderte Prüfung und die Anzeige des Berichts; Rechtsgrundlage ist die Durchführung dieser Prüfung (Art. 6 Abs. 1 lit. b DSGVO). Die Datei wird nur im Arbeitsspeicher des Servers verarbeitet, nicht absichtlich dauerhaft gespeichert (tmpfs) und unmittelbar nach der Prüfung gelöscht, auch bei Fehlern oder Zeitüberschreitungen. Weder die Datei noch der Bericht werden gespeichert oder protokolliert; der Bericht wird nur an deinen Browser gesendet. Die Prüfprogramme laufen auf demselben Server in Nürnberg (AlphaVPS), ohne Internetzugang. Außer dass sie auf dem Weg zu unserem Server Cloudflare passieren (siehe „Cloudflare“), werden die Daten an niemanden weitergegeben.",
      "In den Server-Protokollen erscheinen deine IP-Adresse, die Uhrzeit, die Adresse /api/validate/upload und ein kurzer Status, nie der Inhalt der Datei.",
    ],
    whyHeading: "Warum, und auf welcher Rechtsgrundlage",
    why: {
      before:
        "Um dich zu benachrichtigen, sobald der gehostete openinvoicexml-Dienst verfügbar ist, und um zu verstehen, wer interessiert ist und was benötigt wird — das hilft, Prioritäten für die Entwicklung zu setzen. Diese Verarbeitung beruht auf deiner Einwilligung (Art. 6 Abs. 1 lit. a DSGVO) — der Checkbox, die du beim Absenden des Formulars ankreuzt. Du kannst diese Einwilligung jederzeit widerrufen, genauso einfach wie du sie erteilt hast, per E-Mail an ",
      email: "contact@openinvoicexml.com",
      after:
        "; der Widerruf hat keine Auswirkung auf die Verarbeitung, die vor diesem Zeitpunkt bereits erfolgt ist.",
    },
    whereStoredHeading: "Wo die Daten gespeichert werden",
    whereStored:
      "Auf einem Server, den wir selbst betreiben und kontrollieren: einem VPS in Nürnberg, Deutschland, bereitgestellt von AlphaVPS — nicht bei einem Drittanbieter für Mailinglisten oder Formulardienste. Außer an unseren Hosting-Anbieter AlphaVPS und an Cloudflare, das die Seite ausliefert (siehe „Cloudflare“), werden personenbezogene Daten nicht an Dritte weitergegeben. Wir verwenden auf dieser Seite keine Analyse- oder Tracking-Tools von Drittanbietern.",
    cloudflareHeading: "Cloudflare",
    cloudflare: [
      "openinvoicexml.com und api.openinvoicexml.com werden über Cloudflare ausgeliefert. Jede Anfrage deines Browsers an diese Adressen geht zuerst an Cloudflare, das sie an unseren Server weiterleitet und die Antwort zurückgibt. Cloudflare entschlüsselt diese Verbindung und verschlüsselt sie neu (TLS); technisch verarbeitet Cloudflare daher den vollständigen Inhalt jeder Anfrage, auch eine Rechnung, die du prüfen lässt, sowie die Anfragedaten: deine IP-Adresse, Datum und Uhrzeit, die angeforderte Adresse, technische Anfrage-Header und den User-Agent deines Browsers. Die älteren Adressen unter openinvoicexml.de werden nicht über Cloudflare ausgeliefert; sie leiten nur zu openinvoicexml.com weiter.",
      "Zweck: die Seite zuverlässig auszuliefern und sie und unseren Server vor Angriffen und Missbrauch zu schützen; unser Server nimmt Verbindungen für diese Adressen nur von Cloudflare an. Rechtsgrundlage ist unser berechtigtes Interesse an einer sicheren und erreichbaren Website (Art. 6 Abs. 1 lit. f DSGVO) und, für eine Rechnung, die du prüfen lässt, die Durchführung der von dir angeforderten Prüfung (Art. 6 Abs. 1 lit. b DSGVO).",
      "Cloudflare verarbeitet diese Daten in unserem Auftrag auf Grundlage seines Auftragsverarbeitungsvertrags (Data Processing Addendum, Art. 28 DSGVO). Anbieter ist Cloudflare, Inc., 101 Townsend St., San Francisco, CA 94107, USA; Daten können daher in den USA und anderen Ländern außerhalb der EU verarbeitet werden. Garantien für diese Übermittlung: Cloudflare, Inc. ist nach dem EU-U.S. Data Privacy Framework zertifiziert, und sein Auftragsverarbeitungsvertrag enthält die EU-Standardvertragsklauseln. Wie lange Cloudflare Anfragedaten auf seiner Seite aufbewahrt, regeln die eigenen Bedingungen und die Datenschutzerklärung von Cloudflare (cloudflare.com/privacypolicy).",
    ],
    howLongHeading: "Wie lange wir sie speichern",
    howLong:
      "Bis der gehostete Dienst startet und du benachrichtigt wurdest, bis du deine Einwilligung widerrufst oder Löschung beantragst, oder für maximal 24 Monate ab der Anmeldung — je nachdem, was zuerst eintritt.",
    serverLogsHeading: "Server-Protokolle",
    serverLogs:
      "Wenn du diese Seite besuchst oder ein Formular absendest, protokolliert unser Webserver automatisch deine IP-Adresse, Datum und Uhrzeit, die angeforderte Adresse mit Methode, den Status, die Referrer-Angabe und den User-Agent deines Browsers. Unser Backend protokolliert IP-Adresse, Zeit, Methode, Adresse und Status der Anfrage sowie bei Prüfungen ein kurzes Ergebnis wie „geprüft“ oder „abgelehnt“. Wir nutzen diese Protokolle ausschließlich für den sicheren Betrieb der Seite — zum Beispiel, um Missbrauch zu erkennen und zu begrenzen, wie oft ein Formular abgesendet werden kann. Rechtsgrundlage ist unser berechtigtes Interesse am sicheren Betrieb der Website (Art. 6 Abs. 1 lit. f DSGVO). Die Protokolldateien werden nach Größe rotiert, mit bis zu 3 Dateien à 10 MB je konfiguriertem Protokollstrom; ältere Einträge werden überschrieben, wie lange das dauert, hängt vom Datenaufkommen ab. Die Protokolle werden nicht mit deinen Anmeldedaten zusammengeführt.",
    usageHeading: "Nutzungszähler",
    usage: [
      "Um zu sehen, wie oft openinvoicexml genutzt wird, zählen wir vier Aktionen: eine Rechnung erstellen, eine XML-Datei herunterladen, eine PDF-Datei herunterladen und eine Datei auf der Seite „Rechnung prüfen“ prüfen. Bei jeder dieser Aktionen sendet dein Browser eine kurze Anfrage ohne Inhalt an unseren Server, zum Beispiel an /api/usage/invoice_created.",
      "Unser Webserver schreibt dafür nur das Datum und den Namen der Aktion in eine eigene Datei, zum Beispiel „2026-11-30 invoice_created“. Rechnungsinhalte, IP-Adressen, Uhrzeiten, Cookies oder Kennungen werden in dieser Datei nicht gespeichert, und auf deinem Gerät wird dafür nichts gespeichert. Gezählte Anfragen erscheinen nicht in den normalen Server-Protokollen.",
      "Um Missbrauch zu verringern, begrenzt unser Webserver, wie viele solcher Anfragen pro IP-Adresse möglich sind; dafür wird deine IP-Adresse kurz im Arbeitsspeicher des Webservers verarbeitet. Abgelehnte Anfragen (zum Beispiel zu viele in kurzer Zeit) werden wie andere Anfragen mit IP-Adresse, Uhrzeit und Adresse in den Server-Protokollen festgehalten (siehe „Server-Protokolle“). Wie jede Anfrage an diese Seite läuft auch diese über Cloudflare (siehe „Cloudflare“).",
      "Sendet dein Browser „Global Privacy Control“ oder „Do Not Track“, sendet die Seite diese Anfragen nicht. Die Datei bewahren wir auf, solange wir openinvoicexml betreiben; wir werten daraus nur Tages- und Gesamtsummen aus. Rechtsgrundlage ist unser berechtigtes Interesse, zu erkennen, ob und wie oft der Dienst genutzt wird, und die Zählung vor Missbrauch zu schützen (Art. 6 Abs. 1 lit. f DSGVO).",
    ],
    deviceHeading: "Daten auf deinem Gerät",
    device:
      "Die Seite speichert in deinem Browser (localStorage) nur deine Spracheinstellung und, falls du sie wählst, die Einstellung zur zusätzlichen Prüfung von Rechnungen. Diese Werte werden nicht an uns gesendet. Rechnungsentwürfe speichert die Seite nicht im Browser: Ein Entwurf ist eine JSON-Datei, die du selbst herunterlädst und aufbewahrst.",
    yourRightsHeading: "Deine Rechte",
    rightsIntro: "Nach der DSGVO hast du das Recht:",
    rights: [
      "Auskunft über die von uns gespeicherten personenbezogenen Daten zu erhalten",
      "unrichtige Daten berichtigen zu lassen (Berichtigung)",
      "deine Daten löschen zu lassen (Löschung)",
      "die Verarbeitung deiner Daten einzuschränken",
      "der Verarbeitung zu widersprechen",
      "deine Daten in einem übertragbaren Format zu erhalten (Datenübertragbarkeit)",
      "die Einwilligung jederzeit zu widerrufen (siehe oben)",
    ],
    automated:
      "Es findet keine automatisierte Entscheidungsfindung oder Profilbildung statt.",
    exerciseRights: {
      before: "Um eines dieser Rechte auszuüben, sende eine E-Mail an ",
      email: "contact@openinvoicexml.com",
      after:
        ". Du hast außerdem das Recht, Beschwerde bei einer Datenschutzaufsichtsbehörde einzureichen — insbesondere bei der Berliner Beauftragten für Datenschutz und Informationsfreiheit oder bei der Aufsichtsbehörde deines eigenen EU-Mitgliedstaats.",
    },
  },
  en: {
    metaTitle: "Privacy — openinvoicexml",
    metaDescription:
      "Privacy notice for openinvoicexml: beta signup, developer feedback and the optional invoice check, in line with Art. 13 GDPR.",
    heading: "Privacy notice",
    intro:
      "This page explains what happens to your data when you use this site, sign up through the openinvoicexml beta program or developer feedback form, or have an invoice checked, in line with Art. 13 GDPR.",
    whoResponsibleHeading: "Who's responsible",
    whoResponsible: {
      before: "See the ",
      linkText: "Impressum",
      after:
        " for the full legal identity and address of the data controller. Contact for anything related to this notice:",
      email: "contact@openinvoicexml.com",
    },
    whatWeCollectHeading: "What we collect",
    betaSignup:
      "Beta program signup: your name or company name, your email address, and what best describes you (freelancer, small business, NGO, accountant, or other) — these are required. Optional: a message to us, and whether you'd like to be notified when the beta becomes available. If you choose \"other\", we also store your short free text, plus the time of signup and your consent.",
    developerFeedback:
      "Developer feedback form: your name or company name, your email address, and your role — these are required. Optional: what you'd like to build, and whether you'd like to be contacted when these features are available. If you choose \"other\", we also store your short free text, plus the time of submission and your consent.",
    noAccounts:
      "This is the data we keep permanently in our database. There are no user accounts or logins. In addition, technical server logs and usage counters are created (see below). We don't store invoice contents: invoices you create with openinvoicexml are generated in your browser and stay on your own device. Only if you use the optional check (next sections) is an invoice sent briefly to our server, where it isn't stored. On your device, the site stores only settings (see \"Data on your device\").",
    voluntary:
      "Providing this data is voluntary; without it we can't notify or contact you.",
    invoiceCheckHeading: "Optional invoice check (KoSIT and Mustang)",
    invoiceCheck: [
      "If you tick \"Also check this invoice with the official validators\" when creating an invoice (or click \"check now\" afterwards), your browser sends the generated XML file to our validation server. Without that choice, nothing is sent.",
      "What's sent is the complete invoice, exactly as you download it. It contains what you entered in the form, usually names, addresses, email addresses and VAT IDs of you and your customer, phone number and contact person, bank details, line items and amounts. The file name is not sent.",
      "Purpose: to check the invoice with the KoSIT and Mustang validators and show you the result. The legal basis is carrying out the check you asked for (Art. 6(1)(b) GDPR).",
      "How long: only for the duration of the check (usually under a minute). The invoice is processed only in the server's memory and a temporary in-memory area, not intentionally persisted to storage (tmpfs), and deleted right afterwards, including after errors or timeouts. Invoice contents, validator messages and results are neither logged nor stored. The validators run on the same server in Nuremberg (AlphaVPS), with no internet access. Apart from passing through Cloudflare on the way to our server (see \"Cloudflare\"), the data isn't shared with anyone.",
      "For a check, the server logs (see below) contain your IP address, the time, the address /api/validate and a short status such as \"validated\" or \"rejected\", never the invoice's content.",
    ],
    uploadCheckHeading: "Checking an existing invoice file (\"Validate an invoice\" page)",
    uploadCheck: [
      "When you pick a file on the \"Validate an invoice\" page, it is first read only in your browser. Only when you click \"Validate\" is the file (XML or PDF) sent unchanged to our validation server and checked with KoSIT, Mustang and veraPDF. The file name is not sent.",
      "An invoice file usually contains personal data of both parties, for example names, addresses, VAT IDs, contact details and bank details of the seller and the buyer, even if you didn't issue the invoice yourself. Please only upload files you're allowed to use for this purpose.",
      "The only purpose is the check you asked for and showing you the report; the legal basis is carrying out that check (Art. 6(1)(b) GDPR). The file is processed only in the server's memory, not intentionally persisted to storage (tmpfs), and deleted right after the check, including after errors or timeouts. Neither the file nor the report is stored or logged; the report is only sent to your browser. The validators run on the same server in Nuremberg (AlphaVPS), with no internet access. Apart from passing through Cloudflare on the way to our server (see \"Cloudflare\"), the data isn't shared with anyone.",
      "The server logs contain your IP address, the time, the address /api/validate/upload and a short status, never the file's content.",
    ],
    whyHeading: "Why, and on what legal basis",
    why: {
      before:
        "To notify you when the hosted openinvoicexml service is available, and to understand who is interested and what they need — this helps prioritize what gets built. This processing is based on your consent (Art. 6(1)(a) GDPR) — the checkbox you tick when submitting the form. You can withdraw that consent at any time, as easily as you gave it, by emailing ",
      email: "contact@openinvoicexml.com",
      after: "; withdrawal doesn't affect processing already carried out before that point.",
    },
    whereStoredHeading: "Where it's stored",
    whereStored:
      "On a server we operate and control directly: a VPS located in Nuremberg, Germany, provided by AlphaVPS — not a third-party mailing-list or form-service provider. Apart from our hosting provider AlphaVPS and Cloudflare, which delivers the site (see \"Cloudflare\"), personal data is not shared with third parties. We don't use third-party analytics or tracking on this page.",
    cloudflareHeading: "Cloudflare",
    cloudflare: [
      "openinvoicexml.com and api.openinvoicexml.com are delivered through Cloudflare. Every request from your browser to these addresses first reaches Cloudflare, which forwards it to our server and passes the answer back. Cloudflare decrypts and re-encrypts this connection (TLS), so it technically processes the full content of each request, including an invoice you send for a check, and the request data: your IP address, date and time, the requested address, technical request headers and your browser's user agent. The older addresses under openinvoicexml.de are not delivered through Cloudflare; they only redirect to openinvoicexml.com.",
      "Purpose: to deliver the site reliably and to protect it and our server against attacks and abuse; our server accepts connections for these addresses only from Cloudflare. The legal basis is our legitimate interest in a secure and available website (Art. 6(1)(f) GDPR) and, for an invoice you send for a check, carrying out the check you asked for (Art. 6(1)(b) GDPR).",
      "Cloudflare processes this data on our behalf under its Data Processing Addendum (Art. 28 GDPR). The provider is Cloudflare, Inc., 101 Townsend St., San Francisco, CA 94107, USA, so data may be processed in the USA and other countries outside the EU. Safeguards for this transfer: Cloudflare, Inc. is certified under the EU-U.S. Data Privacy Framework, and its Data Processing Addendum includes the EU Standard Contractual Clauses. How long Cloudflare keeps request data on its side is set out in Cloudflare's own terms and privacy policy (cloudflare.com/privacypolicy).",
    ],
    howLongHeading: "How long we keep it",
    howLong:
      "Until the hosted service launches and you've been notified, until you withdraw consent or request deletion, or for a maximum of 24 months from signup — whichever comes first.",
    serverLogsHeading: "Server logs",
    serverLogs:
      "When you visit this site or submit a form, our web server automatically records your IP address, the date and time, the requested address with its method, the status, the referrer and your browser's user agent. Our backend records the IP address, time, method, address and status of the request and, for checks, a short outcome such as \"validated\" or \"rejected\". We use these logs only to run the site securely — for example, to detect abuse and to limit how often a form can be submitted. The legal basis is our legitimate interest in operating a secure website (Art. 6(1)(f) GDPR). Log files are size-rotated, with up to 3 files of 10 MB per configured log stream; older entries are overwritten, and how long that takes depends on traffic. Logs are not combined with your signup data.",
    usageHeading: "Usage counters",
    usage: [
      "To see how often openinvoicexml is used, we count four actions: creating an invoice, downloading an XML file, downloading a PDF file, and checking a file on the \"Validate an invoice\" page. For each of these actions your browser sends a short request with no content to our server, for example to /api/usage/invoice_created.",
      "For this, our web server writes only the date and the name of the action to a separate file, for example \"2026-11-30 invoice_created\". No invoice contents, IP addresses, times of day, cookies or identifiers are stored in this file, and nothing is stored on your device for it. Counted requests do not appear in the normal server logs.",
      "To reduce abuse, our web server limits how many of these requests each IP address can make; for this, your IP address is processed briefly in the web server's memory. Rejected requests (for example, too many in a short time) are recorded in the server logs like other requests, with IP address, time and address (see \"Server logs\"). Like every request to this site, these requests pass through Cloudflare (see \"Cloudflare\").",
      "If your browser sends \"Global Privacy Control\" or \"Do Not Track\", the site does not send these requests. We keep the file for as long as we operate openinvoicexml and only use it for daily and overall totals. The legal basis is our legitimate interest in knowing whether and how often the service is used and in protecting the counting against abuse (Art. 6(1)(f) GDPR).",
    ],
    deviceHeading: "Data on your device",
    device:
      "The site stores only your language setting and, if you choose it, the setting for the additional invoice check in your browser (localStorage). These values are not sent to us. The site does not store invoice drafts in the browser: a draft is a JSON file that you download and keep yourself.",
    yourRightsHeading: "Your rights",
    rightsIntro: "Under GDPR, you have the right to:",
    rights: [
      "access the personal data we hold about you",
      "have inaccurate data corrected (rectification)",
      "have your data deleted (erasure)",
      "restrict how we process your data",
      "object to processing",
      "receive your data in a portable format (data portability)",
      "withdraw consent at any time (see above)",
    ],
    automated: "There is no automated decision-making or profiling.",
    exerciseRights: {
      before: "To exercise any of these, email ",
      email: "contact@openinvoicexml.com",
      after:
        ". You also have the right to lodge a complaint with a data protection supervisory authority — in particular the Berliner Beauftragte für Datenschutz und Informationsfreiheit (Berlin Commissioner for Data Protection and Freedom of Information), or the supervisory authority of your own EU member state.",
    },
  },
};
