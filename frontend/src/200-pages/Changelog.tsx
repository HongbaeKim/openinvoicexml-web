import type { JSX } from "react";
import { Header } from "../100-layout/Header";
import { Footer } from "../100-layout/Footer";
import { StatusList } from "../800-beta/StatusList";
import { useTranslation, usePageMeta } from "../000-core/i18n";
import { changelogDict, type ChangelogEntry } from "./Changelog.i18n";

const ENGINE_REPO = "https://github.com/HongbaeKim/openinvoicexml";
const LINK_CLASS = "text-accent no-underline hover:underline";

function EntryList({ entries }: { entries: ChangelogEntry[] }): JSX.Element {
  return (
    <ul className="m-0 list-none space-y-3 p-0">
      {entries.map((entry) => (
        <li key={entry.text} className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
          <span className="flex-none text-sm whitespace-nowrap text-text-muted sm:w-28">
            {entry.date}
          </span>
          <span className="text-text">{entry.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function Changelog(): JSX.Element {
  const { t } = useTranslation(changelogDict);
  usePageMeta({ title: t.metaTitle, description: t.metaDescription });

  return (
    <>
      <Header />
      <main className="mx-auto max-w-[720px] space-y-14 px-5 pt-12 pb-20">
        <section>
          <h1 className="mb-3 text-[2.1rem] leading-[1.25] text-text">{t.heading}</h1>
          <p className="text-[1.05rem] text-text">{t.intro}</p>
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.websiteHeading}</h2>
          <EntryList entries={t.websiteEntries} />
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.engineHeading}</h2>
          <EntryList entries={t.engineEntries} />
          <p className="mt-4 text-sm">
            {t.engineLinksBefore}
            <a className={LINK_CLASS} href={`${ENGINE_REPO}/releases`} target="_blank" rel="noopener noreferrer">
              {t.releasesLink}
            </a>
            {t.engineLinksBetween}
            <a
              className={LINK_CLASS}
              href={`${ENGINE_REPO}/blob/main/CHANGELOG.md`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t.changelogLink}
            </a>
            {t.engineLinksAfter}
          </p>
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.historyHeading}</h2>
          <p className="mb-4">
            {t.history.before}
            <a
              className={LINK_CLASS}
              href="https://www.prototypefund.de/projects/openinvoicexml"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t.history.linkText}
            </a>
            {t.history.after}
          </p>
          <StatusList />
        </section>
      </main>

      <Footer />
    </>
  );
}
