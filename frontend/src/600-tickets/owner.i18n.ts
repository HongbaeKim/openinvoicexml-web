import type { Lang } from "../000-core/i18n";

// 24: visitor identity, session and "my posts" texts (de/en).
export const ownerDict: Record<
  Lang,
  {
    locale: string;
    // submission forms
    signedInNotice: string;
    forgetDevice: string;
    setPassword: string;
    confirmPassword: string;
    show: string;
    hide: string;
    passwordNotes: string[];
    remember: string;
    rememberHint: string;
    haveRecoveryId: string;
    signInLink: string;
    passwordTooShort: string;
    passwordMismatch: string;
    passwordRequired: string;
    sessionExpired: string;
    busy: string;
    consentCookie: string;
    // recovery ID box
    recoveryTitle: string;
    recoveryText: string;
    copy: string;
    copied: string;
    // my posts page
    metaTitle: string;
    heading: string;
    intro: string;
    signInHeading: string;
    signInIntro: string;
    recoveryIdLabel: string;
    passwordLabel: string;
    signIn: string;
    notAuthorized: string;
    tooManyAttempts: string;
    yourTickets: string;
    yourReplies: string;
    none: string;
    loadMore: string;
    status: Record<string, string>;
    editPending: string;
    ticketDeleted: string;
    onTicket: (title: string) => string;
    edit: string;
    remove: string;
    save: string;
    cancel: string;
    editConsent: string;
    editSaved: string;
    deleteConfirmCheck: string;
    deleteConfirmDialog: string;
    deleteTicketNote: string;
    deleted: string;
    deletedTombstone: string;
    accountHeading: string;
    signedInUntil: (date: string) => string;
    browserSessionOnly: string;
    signedOutDone: string;
    forgotCredentials: string;
    genericError: string;
    // ticket page marks
    yourTicket: string;
    yourReply: string;
    manage: string;
    edited: string;
    tombstoneText: string;
    tombstoneTitle: string;
    myPostsLink: string;
  }
> = {
  de: {
    locale: "de-DE",
    signedInNotice: "Dieses Gerät ist angemeldet – der Beitrag wird deinem Besucherprofil zugeordnet.",
    forgetDevice: "Abmelden",
    setPassword: "Verwaltungspasswort festlegen",
    confirmPassword: "Passwort bestätigen",
    show: "Anzeigen",
    hide: "Verbergen",
    passwordNotes: [
      "Mit diesem Passwort und deiner Wiederherstellungs-ID kannst du alle deine Beiträge später bearbeiten oder löschen – auch auf einem anderen Gerät. Du legst es nur einmal fest.",
      "Verwende kein Passwort, das du schon woanders nutzt – besonders nicht dein E-Mail-Passwort.",
      "Ein vergessenes Passwort kann nicht wiederhergestellt werden. Du kannst dann mit deinem nächsten Beitrag ein neues Besucherprofil anlegen oder uns unter contact@openinvoicexml.com schreiben.",
    ],
    remember: "Dieses Gerät 1 Jahr angemeldet lassen",
    rememberHint: "Auf gemeinsam genutzten Computern nicht ankreuzen: dann endet die Anmeldung, wenn du den Browser schließt.",
    haveRecoveryId: "Du hast schon eine Wiederherstellungs-ID?",
    signInLink: "Anmelden",
    passwordTooShort: "Das Passwort muss mindestens 12 Zeichen lang sein.",
    passwordMismatch: "Die Passwörter stimmen nicht überein.",
    passwordRequired: "Bitte lege ein Verwaltungspasswort fest oder melde dich an.",
    sessionExpired:
      "Deine Anmeldung ist abgelaufen. Bitte melde dich unter „Meine Beiträge“ wieder an und sende den Beitrag dann erneut – dein Text bleibt erhalten.",
    busy: "Der Server ist gerade ausgelastet. Bitte versuche es in einigen Sekunden erneut.",
    consentCookie: " Dieser Browser bleibt mit einem technisch notwendigen Cookie angemeldet.",
    recoveryTitle: "Deine Wiederherstellungs-ID",
    recoveryText:
      "Notiere dir diese ID jetzt – sie wird nie wieder angezeigt. Mit ihr und deinem Verwaltungspasswort meldest du dich auf jedem Gerät und nach Ablauf eines Jahres wieder an und erreichst alle deine Beiträge.",
    copy: "Kopieren",
    copied: "Kopiert",
    metaTitle: "Meine Beiträge — openinvoicexml",
    heading: "Meine Beiträge",
    intro: "Hier siehst, bearbeitest und löschst du deine Tickets und Antworten – ohne Benutzerkonto.",
    signInHeading: "Anmelden",
    signInIntro: "Melde dich mit deiner Wiederherstellungs-ID und deinem Verwaltungspasswort an.",
    recoveryIdLabel: "Wiederherstellungs-ID",
    passwordLabel: "Verwaltungspasswort",
    signIn: "Anmelden",
    notAuthorized: "Anmeldung fehlgeschlagen. Bitte prüfe ID und Passwort.",
    tooManyAttempts: "Zu viele Versuche. Bitte versuche es später erneut.",
    yourTickets: "Deine Tickets",
    yourReplies: "Deine Antworten",
    none: "Keine.",
    loadMore: "Weitere laden",
    status: { pending: "Wird geprüft", published: "Veröffentlicht", rejected: "Abgelehnt" },
    editPending: "Änderung wird geprüft",
    ticketDeleted: "Ticket vom Verfasser gelöscht",
    onTicket: (title) => `zu „${title}“`,
    edit: "Bearbeiten",
    remove: "Löschen",
    save: "Speichern",
    cancel: "Abbrechen",
    editConsent:
      "Ich bin einverstanden, dass die geänderte Fassung nach Prüfung veröffentlicht wird. Meine E-Mail-Adresse bleibt privat.",
    editSaved: "Deine Änderung wird geprüft. Bis dahin bleibt die bisherige Version sichtbar.",
    deleteConfirmCheck: "Ich verstehe, dass das Löschen endgültig ist.",
    deleteConfirmDialog: "Wirklich endgültig löschen?",
    deleteTicketNote:
      "Haben andere geantwortet oder gibt es eine offizielle Antwort, bleiben diese erhalten; dein Text, dein Name, deine E-Mail-Adresse und deine eigenen Antworten in diesem Ticket werden entfernt.",
    deleted: "Gelöscht.",
    deletedTombstone: "Gelöscht. Die Antworten anderer bleiben unter einem Hinweis erhalten.",
    accountHeading: "Anmeldung",
    signedInUntil: (date) => `Angemeldet bis spätestens ${date}.`,
    browserSessionOnly: "Die Anmeldung endet, wenn du den Browser schließt.",
    signedOutDone: "Abgemeldet.",
    forgotCredentials:
      "Zugangsdaten vergessen? Lege mit deinem nächsten Beitrag ein neues Besucherprofil an oder schreib uns an contact@openinvoicexml.com.",
    genericError: "Das hat nicht geklappt. Bitte versuche es später erneut.",
    yourTicket: "Dein Ticket",
    yourReply: "Deine Antwort",
    manage: "Verwalten",
    edited: "Bearbeitet",
    tombstoneText: "Dieses Ticket wurde vom Verfasser gelöscht.",
    tombstoneTitle: "Vom Verfasser gelöscht",
    myPostsLink: "Meine Beiträge →",
  },
  en: {
    locale: "en-GB",
    signedInNotice: "This device is signed in – the post is linked to your visitor identity.",
    forgetDevice: "Sign out",
    setPassword: "Set a management password",
    confirmPassword: "Confirm password",
    show: "Show",
    hide: "Hide",
    passwordNotes: [
      "With this password and your recovery ID you can edit or delete all your posts later – also on another device. You set it only once.",
      "Don't use a password you already use elsewhere – especially not your email password.",
      "A forgotten password cannot be recovered. You can then create a new visitor identity with your next post or write to us at contact@openinvoicexml.com.",
    ],
    remember: "Keep this device signed in for 1 year",
    rememberHint: "Leave unticked on shared computers: you are then signed out when you close the browser.",
    haveRecoveryId: "Already have a recovery ID?",
    signInLink: "Sign in",
    passwordTooShort: "The password must be at least 12 characters long.",
    passwordMismatch: "The passwords don't match.",
    passwordRequired: "Please set a management password or sign in.",
    sessionExpired:
      "Your sign-in has expired. Please sign in again under “My posts” and send the post again – your text is kept.",
    busy: "The server is busy right now. Please try again in a few seconds.",
    consentCookie: " This browser stays signed in with a strictly necessary cookie.",
    recoveryTitle: "Your recovery ID",
    recoveryText:
      "Write this ID down now – it will never be shown again. With it and your management password you sign in again on any device and after one year, and reach all your posts.",
    copy: "Copy",
    copied: "Copied",
    metaTitle: "My posts — openinvoicexml",
    heading: "My posts",
    intro: "View, edit and delete your tickets and replies here – without an account.",
    signInHeading: "Sign in",
    signInIntro: "Sign in with your recovery ID and your management password.",
    recoveryIdLabel: "Recovery ID",
    passwordLabel: "Management password",
    signIn: "Sign in",
    notAuthorized: "Sign-in failed. Please check the ID and password.",
    tooManyAttempts: "Too many attempts. Please try again later.",
    yourTickets: "Your tickets",
    yourReplies: "Your replies",
    none: "None.",
    loadMore: "Load more",
    status: { pending: "Under review", published: "Published", rejected: "Rejected" },
    editPending: "Edit under review",
    ticketDeleted: "Ticket deleted by its author",
    onTicket: (title) => `on “${title}”`,
    edit: "Edit",
    remove: "Delete",
    save: "Save",
    cancel: "Cancel",
    editConsent: "I agree that the edited version is published after review. My email address stays private.",
    editSaved: "Your edit will be reviewed. Until then the previous version stays visible.",
    deleteConfirmCheck: "I understand that deleting is permanent.",
    deleteConfirmDialog: "Really delete permanently?",
    deleteTicketNote:
      "If others replied or there is an official answer, those stay; your text, name, email address and your own replies in this ticket are removed.",
    deleted: "Deleted.",
    deletedTombstone: "Deleted. Other people's replies stay under a notice.",
    accountHeading: "Sign-in",
    signedInUntil: (date) => `Signed in until ${date} at the latest.`,
    browserSessionOnly: "You are signed out when you close the browser.",
    signedOutDone: "Signed out.",
    forgotCredentials:
      "Forgot your credentials? Create a new visitor identity with your next post or write to us at contact@openinvoicexml.com.",
    genericError: "That didn't work. Please try again later.",
    yourTicket: "Your ticket",
    yourReply: "Your reply",
    manage: "Manage",
    edited: "Edited",
    tombstoneText: "This ticket was deleted by its author.",
    tombstoneTitle: "Deleted by its author",
    myPostsLink: "My posts →",
  },
};
