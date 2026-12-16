import type { Lang } from "../000-core/i18n";
import type { TicketCategory, TicketStatus } from "../000-core/api";

export const ticketsDict: Record<
  Lang,
  {
    locale: string;
    metaTitle: string;
    metaDescription: string;
    heading: string;
    intro: string;
    newTicket: string;
    searchLabel: string;
    searchPlaceholder: string;
    categoryLabel: string;
    statusLabel: string;
    all: string;
    categories: Record<TicketCategory, string>;
    statuses: Record<TicketStatus, string>;
    answered: string;
    empty: string;
    loadError: string;
    loading: string;
    previous: string;
    next: string;
    pageOf: (page: number, pages: number) => string;
    // detail
    backToList: string;
    publishedOn: string;
    officialAnswer: string;
    notFoundHeading: string;
    notFoundText: string;
    // new ticket form
    newMetaTitle: string;
    newHeading: string;
    publicNotice: string;
    titleLabel: string;
    messageLabel: string;
    emailLabel: string;
    emailHint: string;
    consent: { before: string; linkText: string; after: string };
    mandatoryLegend: string;
    submit: string;
    success: string;
    tooShort: string;
    invalidEmail: string;
    consentRequired: string;
    genericError: string;
    networkError: string;
    rateLimited: Record<string, string>;
    retryIn: (text: string) => string;
    minutes: (n: number) => string;
    hours: (n: number) => string;
    // 22: replies
    replies: (n: number) => string;
    discussion: (n: number) => string;
    noReplies: string;
    replyLabel: string;
    adminBadge: string;
    loadMore: string;
    replyHeading: string;
    replyNotice: string;
    replyMessageLabel: string;
    replyConsent: { before: string; linkText: string; after: string };
    replySubmit: string;
    replySuccess: string;
    replyTooShort: string;
    replyClosed: string;
    replyMinute: string;
    // 23: display names
    anonymous: string;
    by: (name: string) => string;
    nameLabel: string;
    nameHint: string;
    namesNotVerified: string;
    invalidName: string;
    reservedName: string;
    officialReply: string;
  }
> = {
  de: {
    locale: "de-DE",
    metaTitle: "Feedback & Fragen — openinvoicexml",
    metaDescription:
      "Öffentliche Tickets zu openinvoicexml: Feedback, Funktionswünsche und Fragen zur E-Rechnung, mit offiziellen Antworten.",
    heading: "Feedback & Fragen",
    intro:
      "Teile deine Erfahrungen, wünsch dir Funktionen oder stell Fragen zur E-Rechnung. Freigegebene Tickets und unsere Antworten sind hier für alle sichtbar.",
    newTicket: "Neues Ticket →",
    searchLabel: "Suche",
    searchPlaceholder: "Titel oder Text durchsuchen",
    categoryLabel: "Kategorie",
    statusLabel: "Status",
    all: "Alle",
    categories: { feedback: "Feedback", feature: "Funktionswunsch", question: "Frage" },
    statuses: { open: "Offen", answered: "Beantwortet", closed: "Geschlossen" },
    answered: "beantwortet",
    empty: "Keine Tickets gefunden.",
    loadError: "Die Tickets konnten nicht geladen werden. Bitte versuche es später erneut.",
    loading: "Wird geladen …",
    previous: "← Zurück",
    next: "Weiter →",
    pageOf: (page, pages) => `Seite ${page} von ${pages}`,
    backToList: "← Alle Tickets",
    publishedOn: "Veröffentlicht am",
    officialAnswer: "Antwort von OpenInvoiceXML",
    notFoundHeading: "Ticket nicht gefunden",
    notFoundText: "Dieses Ticket gibt es nicht oder es ist (noch) nicht öffentlich.",
    newMetaTitle: "Neues Ticket — openinvoicexml",
    newHeading: "Neues Ticket",
    publicNotice:
      "Titel, Nachricht und dein Anzeigename (falls angegeben) werden nach Prüfung öffentlich sichtbar. Deine E-Mail-Adresse bleibt privat und wird nie angezeigt. Bitte keine Rechnungen, IBANs, Kundendaten oder Passwörter einfügen.",
    titleLabel: "Titel",
    messageLabel: "Nachricht",
    emailLabel: "E-Mail-Adresse",
    emailHint: "Privat, wird nie angezeigt. Nur für Rückfragen zu deinem Ticket.",
    consent: {
      before:
        "Ich bin einverstanden, dass Titel, Nachricht und – falls angegeben – mein Anzeigename nach Prüfung veröffentlicht werden. Meine E-Mail-Adresse bleibt privat. Details im ",
      linkText: "Datenschutzhinweis",
      after: ".",
    },
    mandatoryLegend: "* Pflichtfeld",
    submit: "Ticket senden",
    success: "Danke! Dein Ticket wird geprüft und erscheint nach Freigabe in der Liste.",
    tooShort: "Bitte gib einen Titel mit mindestens 5 und eine Nachricht mit mindestens 20 Zeichen ein.",
    invalidEmail: "Bitte gib eine gültige E-Mail-Adresse ein.",
    consentRequired: "Bitte bestätige die Einwilligung.",
    genericError: "Das Ticket konnte nicht gesendet werden. Bitte versuche es später erneut.",
    networkError: "Keine Verbindung zum Server. Bitte versuche es später erneut.",
    rateLimited: {
      ip_minute: "Bitte warte eine Minute, bevor du ein weiteres Ticket sendest.",
      comment_ip_day:
        "Von deinem Anschluss wurden in den letzten 24 Stunden bereits 10 Antworten gesendet. Bitte versuche es später erneut.",
      comment_email_day:
        "Mit dieser E-Mail-Adresse wurden in den letzten 24 Stunden bereits 5 Antworten gesendet. Bitte versuche es später erneut.",
      comment_site_day: "In den letzten 24 Stunden sind sehr viele Antworten eingegangen. Bitte versuche es später erneut.",
      ip_day:
        "Von deinem Anschluss wurden in den letzten 24 Stunden bereits 5 Tickets gesendet. Bitte versuche es später erneut.",
      email_day:
        "Mit dieser E-Mail-Adresse wurden in den letzten 24 Stunden bereits 3 Tickets gesendet. Bitte versuche es später erneut.",
      site_day: "In den letzten 24 Stunden sind sehr viele Tickets eingegangen. Bitte versuche es später erneut.",
      default: "Zu viele Anfragen. Bitte warte einen Moment.",
    },
    retryIn: (text) => `Du kannst es in etwa ${text} erneut versuchen.`,
    minutes: (n) => (n === 1 ? "1 Minute" : `${n} Minuten`),
    hours: (n) => (n === 1 ? "1 Stunde" : `${n} Stunden`),
    replies: (n) => (n === 1 ? "1 Antwort" : `${n} Antworten`),
    discussion: (n) => `Diskussion (${n})`,
    noReplies: "Noch keine Antworten.",
    replyLabel: "Antwort",
    adminBadge: "OpenInvoiceXML",
    loadMore: "Weitere Antworten laden",
    replyHeading: "Antworten",
    replyNotice:
      "Deine Antwort und dein Anzeigename (falls angegeben) werden nach Prüfung öffentlich sichtbar. Deine E-Mail-Adresse bleibt privat. Bitte keine Rechnungen, IBANs, Kundendaten oder Passwörter einfügen.",
    replyMessageLabel: "Deine Antwort",
    replyConsent: {
      before:
        "Ich bin einverstanden, dass meine Antwort und – falls angegeben – mein Anzeigename nach Prüfung veröffentlicht werden. Meine E-Mail-Adresse bleibt privat. Details im ",
      linkText: "Datenschutzhinweis",
      after: ".",
    },
    replySubmit: "Antwort senden",
    replySuccess: "Danke! Deine Antwort wird geprüft und erscheint nach Freigabe.",
    replyTooShort: "Bitte gib eine Antwort mit mindestens 2 Zeichen ein.",
    replyClosed: "Dieses Ticket ist geschlossen. Neue Antworten sind nicht möglich.",
    replyMinute: "Bitte warte eine Minute, bevor du einen weiteren Beitrag sendest.",
    anonymous: "Anonym",
    by: (name) => `von ${name}`,
    nameLabel: "Anzeigename (optional)",
    nameHint:
      "Öffentlich sichtbar. Leer lassen für „Anonym“. Kein echter Name nötig. Anzeigenamen sind selbst gewählt und werden nicht überprüft.",
    namesNotVerified: "Anzeigenamen sind selbst gewählt und nicht überprüft.",
    invalidName: "Erlaubt sind Buchstaben, Ziffern, Leerzeichen und . - _ ' (höchstens 30 Zeichen).",
    reservedName: "Dieser Name ist reserviert. Bitte wähle einen anderen.",
    officialReply: "OpenInvoiceXML · Offizielle Antwort",
  },
  en: {
    locale: "en-GB",
    metaTitle: "Feedback & questions — openinvoicexml",
    metaDescription:
      "Public tickets about openinvoicexml: feedback, feature requests and questions about e-invoicing, with official answers.",
    heading: "Feedback & questions",
    intro:
      "Share your experience, request features or ask questions about e-invoicing. Approved tickets and our answers are visible to everyone here.",
    newTicket: "New ticket →",
    searchLabel: "Search",
    searchPlaceholder: "Search titles and text",
    categoryLabel: "Category",
    statusLabel: "Status",
    all: "All",
    categories: { feedback: "Feedback", feature: "Feature request", question: "Question" },
    statuses: { open: "Open", answered: "Answered", closed: "Closed" },
    answered: "answered",
    empty: "No tickets found.",
    loadError: "The tickets could not be loaded. Please try again later.",
    loading: "Loading …",
    previous: "← Previous",
    next: "Next →",
    pageOf: (page, pages) => `Page ${page} of ${pages}`,
    backToList: "← All tickets",
    publishedOn: "Published on",
    officialAnswer: "Answer from OpenInvoiceXML",
    notFoundHeading: "Ticket not found",
    notFoundText: "This ticket does not exist or is not public (yet).",
    newMetaTitle: "New ticket — openinvoicexml",
    newHeading: "New ticket",
    publicNotice:
      "Title, message and your display name (if given) become public after review. Your email address stays private and is never shown. Please don't paste invoices, IBANs, customer data or passwords.",
    titleLabel: "Title",
    messageLabel: "Message",
    emailLabel: "Email address",
    emailHint: "Private, never shown. Only for follow-up questions about your ticket.",
    consent: {
      before:
        "I agree that the title, message and – if given – my display name are published after review. My email address stays private. Details in the ",
      linkText: "privacy notice",
      after: ".",
    },
    mandatoryLegend: "* Required",
    submit: "Send ticket",
    success: "Thank you! Your ticket will be reviewed and appears in the list once approved.",
    tooShort: "Please enter a title of at least 5 and a message of at least 20 characters.",
    invalidEmail: "Please enter a valid email address.",
    consentRequired: "Please confirm the consent.",
    genericError: "The ticket could not be sent. Please try again later.",
    networkError: "No connection to the server. Please try again later.",
    rateLimited: {
      ip_minute: "Please wait a minute before sending another ticket.",
      comment_ip_day: "10 replies have already been sent from your connection in the last 24 hours. Please try again later.",
      comment_email_day: "5 replies have already been sent with this email address in the last 24 hours. Please try again later.",
      comment_site_day: "We have received a lot of replies in the last 24 hours. Please try again later.",
      ip_day: "5 tickets have already been sent from your connection in the last 24 hours. Please try again later.",
      email_day:
        "3 tickets have already been sent with this email address in the last 24 hours. Please try again later.",
      site_day: "We have received a lot of tickets in the last 24 hours. Please try again later.",
      default: "Too many requests. Please wait a moment.",
    },
    retryIn: (text) => `You can try again in about ${text}.`,
    minutes: (n) => (n === 1 ? "1 minute" : `${n} minutes`),
    hours: (n) => (n === 1 ? "1 hour" : `${n} hours`),
    replies: (n) => (n === 1 ? "1 reply" : `${n} replies`),
    discussion: (n) => `Discussion (${n})`,
    noReplies: "No replies yet.",
    replyLabel: "Reply",
    adminBadge: "OpenInvoiceXML",
    loadMore: "Load more replies",
    replyHeading: "Reply",
    replyNotice:
      "Your reply and your display name (if given) become public after review. Your email address stays private. Please don't paste invoices, IBANs, customer data or passwords.",
    replyMessageLabel: "Your reply",
    replyConsent: {
      before:
        "I agree that my reply and – if given – my display name are published after review. My email address stays private. Details in the ",
      linkText: "privacy notice",
      after: ".",
    },
    replySubmit: "Send reply",
    replySuccess: "Thank you! Your reply will be reviewed and appears once approved.",
    replyTooShort: "Please enter a reply of at least 2 characters.",
    replyClosed: "This ticket is closed. New replies are not possible.",
    replyMinute: "Please wait a minute before posting again.",
    anonymous: "Anonymous",
    by: (name) => `by ${name}`,
    nameLabel: "Display name (optional)",
    nameHint:
      "Shown publicly. Leave empty for “Anonymous”. No real name needed. Display names are self-chosen and not verified.",
    namesNotVerified: "Display names are self-chosen and not verified.",
    invalidName: "Letters, digits, spaces and . - _ ' are allowed (at most 30 characters).",
    reservedName: "This name is reserved. Please choose another one.",
    officialReply: "OpenInvoiceXML · Official reply",
  },
};

export const CATEGORY_VALUES: TicketCategory[] = ["feedback", "feature", "question"];
export const STATUS_VALUES: TicketStatus[] = ["open", "answered", "closed"];
export const MAX_PAGE = 50; // the API accepts pages 1–50
