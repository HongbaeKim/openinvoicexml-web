import type { Lang } from "../000-core/i18n";

export const appDict: Record<
  Lang,
  {
    metaTitle: string;
    metaDescription: string;
    toolsIntro: string;
    toolsFree: string;
    createButton: string;
    validateButton: string;
    today: string;
    todayFormat: string;
    future: string;
    futureFormat: string;
    fundedByGovernment: string;
    freeOpenSource: string;
    intro: string;
    createInvoicesTitle: string;
    createInvoicesDescription: string;
    joinBeta: string;
    buildTitle: string;
    buildDescription: string;
    shareNeeds: string;
    statusHeading: string;
    statusNote: string;
    faqHeading: string;
  }
> = {
  de: {
    metaTitle: "openinvoicexml — Elektronische Rechnungen aus Deutschland, Open Source",
    metaDescription:
      "Kostenlos und ohne Anmeldung: XRechnung im Browser erstellen oder eine E-Rechnung (XRechnung, Factur-X/ZUGFeRD) mit den offiziellen Prüfprogrammen prüfen. Mit der Open-Source-Engine OpenInvoiceXML.",
    toolsIntro: "Erstelle eine XRechnung im Browser oder prüfe eine vorhandene E-Rechnung.",
    toolsFree: "Beide Werkzeuge sind kostenlos und ohne Anmeldung nutzbar.",
    createButton: "Rechnung erstellen →",
    validateButton: "Rechnung prüfen →",
    today: "Heute",
    todayFormat: "PDF",
    future: "2028",
    futureFormat: "Strukturierte E-Rechnung",
    fundedByGovernment: "OpenInvoiceXML wurde von Juni bis November 2026 durch den Prototype Fund (BMFTR) gefördert.",
    freeOpenSource: "Kostenlos & Open Source",
    intro: "Bereite dich auf Deutschlands B2B E-Rechnungspflicht 2028 vor.",
    createInvoicesTitle: "Freiberufler, Kleinunternehmen & NGOs",
    createInvoicesDescription: "Frühen Zugang zur geplanten gehosteten Version erhalten",
    joinBeta: "Am Beta-Programm teilnehmen →",
    buildTitle: "Entwickler:innen",
    buildDescription: "Mit OpenInvoiceXML entwickeln",
    shareNeeds: "Teile deine Integrationswünsche →",
    statusHeading: "Aktueller Stand",
    statusNote:
      "Die 5 Phasen oben beschreiben die Open-Source-Engine. Die kostenlosen Werkzeuge „Rechnung erstellen“ und „Rechnung prüfen“ auf dieser Website nutzen sie bereits. Eine gehostete Version für Freiberufler und kleine Unternehmen ist geplant (Beta-Programm oben).",
    faqHeading: "Häufige Fragen",
  },
  en: {
    metaTitle: "openinvoicexml — German e-invoicing, open source",
    metaDescription:
      "Free, no registration: create an XRechnung in your browser or check an e-invoice (XRechnung, Factur-X/ZUGFeRD) with the official validators. Built on the open-source OpenInvoiceXML engine.",
    toolsIntro: "Create an XRechnung in your browser, or check an existing e-invoice.",
    toolsFree: "Both tools are free and need no registration.",
    createButton: "Create an invoice →",
    validateButton: "Validate an invoice →",
    today: "Today",
    todayFormat: "PDF",
    future: "2028",
    futureFormat: "Structured e-invoice",
    fundedByGovernment: "OpenInvoiceXML received funding from the Prototype Fund (BMFTR) from June to November 2026.",
    freeOpenSource: "Free & Open Source",
    intro: "Prepare for Germany's 2028 B2B e-invoicing law.",
    createInvoicesTitle: "Freelancers, Small Businesses & NGOs",
    createInvoicesDescription: "Get early access to the planned hosted version",
    joinBeta: "Join the Beta Program →",
    buildTitle: "Developers",
    buildDescription: "Build with OpenInvoiceXML",
    shareNeeds: "Share your needs →",
    statusHeading: "Where things stand",
    statusNote:
      "The 5 phases above describe the open-source engine. The free tools \"Create an invoice\" and \"Validate an invoice\" on this website already use it. A hosted version for freelancers and small businesses is planned (beta program above).",
    faqHeading: "FAQ",
  },
};
