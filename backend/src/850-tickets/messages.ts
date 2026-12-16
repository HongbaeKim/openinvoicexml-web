// Bilingual 429 answers. nginx answers `ip_minute` itself (same shape, see nginx.conf @tickets_limited); the
// backend answers the three rolling 24 h limits. Rolling window, so no "today" / "tomorrow".
export type DailyLimit = "ip_day" | "email_day" | "site_day";

export const LIMIT_MESSAGES: Record<DailyLimit, { de: string; en: string }> = {
  ip_day: {
    de: "Von deinem Anschluss wurden in den letzten 24 Stunden bereits 5 Tickets gesendet. Bitte versuche es später erneut.",
    en: "5 tickets have already been sent from your connection in the last 24 hours. Please try again later.",
  },
  email_day: {
    de: "Mit dieser E-Mail-Adresse wurden in den letzten 24 Stunden bereits 3 Tickets gesendet. Bitte versuche es später erneut.",
    en: "3 tickets have already been sent with this email address in the last 24 hours. Please try again later.",
  },
  site_day: {
    de: "In den letzten 24 Stunden sind sehr viele Tickets eingegangen. Bitte versuche es später erneut.",
    en: "We have received a lot of tickets in the last 24 hours. Please try again later.",
  },
};

// 22: replies have their own rolling 24 h budgets (the per-minute nginx limit is shared with tickets).
export type CommentLimit = "comment_ip_day" | "comment_email_day" | "comment_site_day";

export const COMMENT_LIMIT_MESSAGES: Record<CommentLimit, { de: string; en: string }> = {
  comment_ip_day: {
    de: "Von deinem Anschluss wurden in den letzten 24 Stunden bereits 10 Antworten gesendet. Bitte versuche es später erneut.",
    en: "10 replies have already been sent from your connection in the last 24 hours. Please try again later.",
  },
  comment_email_day: {
    de: "Mit dieser E-Mail-Adresse wurden in den letzten 24 Stunden bereits 5 Antworten gesendet. Bitte versuche es später erneut.",
    en: "5 replies have already been sent with this email address in the last 24 hours. Please try again later.",
  },
  comment_site_day: {
    de: "In den letzten 24 Stunden sind sehr viele Antworten eingegangen. Bitte versuche es später erneut.",
    en: "We have received a lot of replies in the last 24 hours. Please try again later.",
  },
};

// 24: a new visitor identity comes only with a first post; at most 5 per IP per rolling 24 h.
export const IDENTITY_LIMIT_MESSAGE = {
  de: "Von deinem Anschluss wurden in den letzten 24 Stunden bereits mehrere neue Besucherprofile angelegt. Bitte melde dich mit deiner Wiederherstellungs-ID an oder versuche es später erneut.",
  en: "Several new visitor identities have already been created from your connection in the last 24 hours. Please sign in with your recovery ID or try again later.",
};
