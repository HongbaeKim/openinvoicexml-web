import { lazy, type ComponentType, type LazyExoticComponent } from "react";

export interface Route {
  component: LazyExoticComponent<ComponentType>;
  /** Preview pages stay out of search engines until they are made public. */
  noindex?: boolean;
}

// Page titles and descriptions come from each page's own i18n dictionary (usePageMeta); the landing
// page's static copy lives in index.html. To add a page, add one line here.
export const routes: Record<string, Route> = {
  "/": { component: lazy(() => import("../200-pages/App").then((m) => ({ default: m.App }))) },
  "/privacy": {
    component: lazy(() => import("../200-pages/Privacy").then((m) => ({ default: m.Privacy }))),
  },
  "/impressum": {
    component: lazy(() => import("../200-pages/Impressum").then((m) => ({ default: m.Impressum }))),
  },
  "/changelog": {
    component: lazy(() => import("../200-pages/Changelog").then((m) => ({ default: m.Changelog }))),
  },
  "/feedback": {
    component: lazy(() => import("../600-tickets/TicketsPage").then((m) => ({ default: m.TicketsPage }))),
  },
  // 24: private "my posts" page (no search indexing).
  "/feedback/mine": {
    component: lazy(() => import("../600-tickets/MinePage").then((m) => ({ default: m.MinePage }))),
    noindex: true,
  },
  "/feedback/new": {
    component: lazy(() => import("../600-tickets/NewTicketPage").then((m) => ({ default: m.NewTicketPage }))),
  },
  // Sign-ups paused (17), 2026-11-30. 
  /*
  "/beta": {
    component: lazy(() => import("../800-beta/BetaPage").then((m) => ({ default: m.BetaPage }))),
  },
  "/developer": {
    component: lazy(() =>
      import("../900-developer/DeveloperPage").then((m) => ({ default: m.DeveloperPage })),
    ),
  },
  */
  "/invoicing": {
    component: lazy(() =>
      import("../700-invoicing/InvoicingPage").then((m) => ({ default: m.InvoicingPage })),
    ),
  },
  "/validate": {
    component: lazy(() =>
      import("../700-invoicing/validate/ValidatePage").then((m) => ({ default: m.ValidatePage })),
    ),
  },
};

// 20: one pattern route next to the exact ones above: /feedback/<digits> → a single public ticket.
export const TICKET_PATH_RE = /^\/feedback\/\d+$/;
export const ticketRoute: Route = {
  component: lazy(() => import("../600-tickets/TicketPage").then((m) => ({ default: m.TicketPage }))),
};
