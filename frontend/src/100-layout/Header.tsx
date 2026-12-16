import type { JSX } from "react";
import { useLanguage, useTranslation } from "../000-core/i18n";
import { Link } from "../000-core/router";
import { headerDict } from "./header.i18n";

// Every page renders its own Header and the router remounts the page on navigation, so the path read here is current.
function currentPath(): string {
  return window.location.pathname.replace(/\/+$/, "") || "/";
}

export function Header(): JSX.Element {
  const { lang, setLang } = useLanguage();
  const { t } = useTranslation(headerDict);
  const here = currentPath();
  // section = true: also current on every sub-page (e.g. /feedback/new, /feedback/mine, /feedback/12).
  const navLink = (href: string, label: string, section = false): JSX.Element => {
    const current = here === href || (section && here.startsWith(`${href}/`));
    return (
      <Link
        href={href}
        aria-current={current ? "page" : undefined}
        className={`no-underline hover:underline ${current ? "font-semibold text-text" : "text-text-muted hover:text-text"}`}
      >
        {label}
      </Link>
    );
  };

  return (
    <header className="border-b border-border">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-text no-underline hover:underline"
        >
          <img src="/logo/OIX.png" alt="" className="h-6 w-6 rounded-full" />
          OpenInvoiceXML
        </Link>
        {/* On a phone the links get their own row below the logo and the language switch. */}
        <nav
          aria-label={t.nav}
          className="order-last flex w-full flex-wrap gap-x-4 gap-y-1 text-sm sm:order-none sm:w-auto"
        >
          {navLink("/invoicing", t.create)}
          {navLink("/validate", t.validate)}
          {navLink("/feedback", t.feedback, true)}
        </nav>
        <div className="flex items-center gap-1 text-xs" role="group" aria-label="Language">
          <button
            type="button"
            onClick={() => setLang("de")}
            aria-pressed={lang === "de"}
            className={`rounded px-1.5 py-1 ${
              lang === "de" ? "font-semibold text-text" : "text-text-muted hover:text-text"
            }`}
          >
            DE
          </button>
          <span aria-hidden="true" className="text-text-muted">
            /
          </span>
          <button
            type="button"
            onClick={() => setLang("en")}
            aria-pressed={lang === "en"}
            className={`rounded px-1.5 py-1 ${
              lang === "en" ? "font-semibold text-text" : "text-text-muted hover:text-text"
            }`}
          >
            EN
          </button>
        </div>
      </div>
    </header>
  );
}
