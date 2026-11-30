import type { Lang } from "../000-core/i18n";

export interface ChangelogEntry {
  date: string;
  text: string;
}

// Keep it alive: when a user-facing feature ships, add one line at the top of `websiteEntries` (de + en).
// Technical engine changes stay in the engine's CHANGELOG.md and GitHub releases, not here.
export const changelogDict: Record<
  Lang,
  {
    metaTitle: string;
    metaDescription: string;
    heading: string;
    intro: string;
    websiteHeading: string;
    websiteEntries: ChangelogEntry[];
    engineHeading: string;
    engineEntries: ChangelogEntry[];
    engineLinksBefore: string;
    releasesLink: string;
    engineLinksBetween: string;
    changelogLink: string;
    engineLinksAfter: string;
    historyHeading: string;
    history: { before: string; linkText: string; after: string };
  }
> = {
  de: {
    metaTitle: "Versionsverlauf — openinvoicexml",
    metaDescription:
      "Was sich auf openinvoicexml.com und in der Open-Source-Engine OpenInvoiceXML geändert hat, und wie das Projekt entstanden ist.",
    heading: "Versionsverlauf",
    intro: "Neuerungen auf dieser Website, Releases der Engine und die Entstehung des Projekts.",
    websiteHeading: "Website",
    websiteEntries: [
      {
        date: "30.11.2026",
        text: "„Rechnung erstellen“ und „Rechnung prüfen“ sind öffentlich: kostenlos und ohne Anmeldung.",
      },
      {
        date: "30.11.2026",
        text: "Rechnung erstellen: IBAN und Kontoinhaber sind Pflichtfelder; IBAN und BIC werden direkt im Browser geprüft.",
      },
      {
        date: "30.11.2026",
        text: "Anmeldungen für das Beta- und das Entwicklerprogramm sind pausiert.",
      },
    ],
    engineHeading: "Engine",
    engineEntries: [
      { date: "30.11.2026", text: "v1.0.0 — erste stabile Version." },
      { date: "Jun–Nov 2026", text: "v0.1.0 bis v0.6.0 — Vorabversionen während der Förderung." },
    ],
    engineLinksBefore: "Alle technischen Änderungen stehen in den ",
    releasesLink: "GitHub-Releases",
    engineLinksBetween: " und im ",
    changelogLink: "CHANGELOG.md",
    engineLinksAfter: ".",
    historyHeading: "Projektentwicklung (Jun–Nov 2026)",
    history: {
      before: "OpenInvoiceXML wurde von Juni bis November 2026 durch den ",
      linkText: "Prototype Fund",
      after: " (BMFTR) gefördert. In dieser Zeit entstand die Engine in fünf Phasen, alle abgeschlossen:",
    },
  },
  en: {
    metaTitle: "Changelog — openinvoicexml",
    metaDescription:
      "What changed on openinvoicexml.com and in the open-source OpenInvoiceXML engine, and how the project was built.",
    heading: "Changelog",
    intro: "Updates to this website, engine releases and how the project was built.",
    websiteHeading: "Website",
    websiteEntries: [
      {
        date: "2026-11-30",
        text: '"Create an invoice" and "Validate an invoice" are public: free and with no registration.',
      },
      {
        date: "2026-11-30",
        text: "Create an invoice: IBAN and account holder are required; IBAN and BIC are checked right in the browser.",
      },
      {
        date: "2026-11-30",
        text: "Sign-ups for the beta and developer programs are paused.",
      },
    ],
    engineHeading: "Engine",
    engineEntries: [
      { date: "2026-11-30", text: "v1.0.0 — first stable release." },
      { date: "Jun–Nov 2026", text: "v0.1.0 to v0.6.0 — pre-releases during the funding period." },
    ],
    engineLinksBefore: "All technical changes are in the ",
    releasesLink: "GitHub releases",
    engineLinksBetween: " and in ",
    changelogLink: "CHANGELOG.md",
    engineLinksAfter: ".",
    historyHeading: "Project development (Jun–Nov 2026)",
    history: {
      before: "OpenInvoiceXML received funding from the ",
      linkText: "Prototype Fund",
      after: " (BMFTR) from June to November 2026. During that time the engine was built in five phases, all completed:",
    },
  },
};
