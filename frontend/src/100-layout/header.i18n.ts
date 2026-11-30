import type { Lang } from "../000-core/i18n";

export const headerDict: Record<Lang, { nav: string; create: string; validate: string }> = {
  de: { nav: "Werkzeuge", create: "Rechnung erstellen", validate: "Rechnung prüfen" },
  en: { nav: "Tools", create: "Create invoice", validate: "Validate invoice" },
};
