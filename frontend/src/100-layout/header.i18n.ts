import type { Lang } from "../000-core/i18n";

export const headerDict: Record<Lang, { nav: string; create: string; validate: string; feedback: string }> = {
  de: { nav: "Navigation", create: "Rechnung erstellen", validate: "Rechnung prüfen", feedback: "Feedback & Fragen" },
  en: { nav: "Navigation", create: "Create invoice", validate: "Validate invoice", feedback: "Feedback & questions" },
};
