import type { JSX } from "react";
import { Header } from "../100-layout/Header";
import { Footer } from "../100-layout/Footer";
import { StatusList } from "../800-beta/StatusList";
import { Faq } from "./Faq";
import { useTranslation, usePageMeta } from "../000-core/i18n";
import { appDict } from "./App.i18n";
import { Link } from "../000-core/router";

export function App(): JSX.Element {
  const { t } = useTranslation(appDict);
  usePageMeta({ title: t.metaTitle, description: t.metaDescription });

  return (
    <>
      <Header />
      <main className="mx-auto max-w-[720px] space-y-10 px-5 pt-12 pb-20">
        <section className="text-center">
          <p className="mb-1 text-[1.05rem] text-text">{t.toolsIntro}</p>
          <p className="mb-5 text-sm text-text-muted">{t.toolsFree}</p>
          <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Link
              className="inline-block rounded-md bg-accent px-[1.4rem] py-[0.7rem] font-semibold text-accent-text no-underline hover:opacity-90"
              href="/invoicing"
            >
              {t.createButton}
            </Link>
            <Link
              className="inline-block rounded-md border border-accent px-[1.4rem] py-[0.7rem] font-semibold text-accent no-underline hover:opacity-90"
              href="/validate"
            >
              {t.validateButton}
            </Link>
          </div>
        </section>

        <section>
          <div className="flex flex-wrap items-center justify-center gap-3 text-center">
            <div className="rounded-[10px] border border-border bg-surface px-5 py-4">
              <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-text-muted uppercase">
                {t.today}
              </p>
              <p className="text-3xl">📄</p>
              <p className="mt-2 text-sm text-text-muted">{t.todayFormat}</p>
            </div>
            <span aria-hidden="true" className="text-xl text-text-muted">
              →
            </span>
            <div className="rounded-[10px] border border-border bg-surface px-5 py-4">
              <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-text-muted uppercase">
                {t.future}
              </p>
              <p className="text-3xl">📄 + XML</p>
              <p className="mt-2 text-sm text-text-muted">{t.futureFormat}</p>
            </div>
          </div>
        </section>

        <section className="text-center">
          <p className="mb-6 text-[1.05rem] text-text">{t.intro}</p>
          <ul className="mb-6 list-none space-y-1 p-0 text-[1.05rem] text-text">
            <li>{t.fundedByGovernment}</li>
            <li>{t.freeOpenSource}</li>
          </ul>
        </section>

        {/* Sign-ups paused (17), 2026-11-30. 
        <section>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-stretch">
            <div className="flex flex-col rounded-[10px] border border-border bg-surface p-5">
              <h3 className="mb-1 text-lg text-text">{t.createInvoicesTitle}</h3>
              <p className="mb-3 text-sm text-text-muted">{t.createInvoicesDescription}</p>
              <Link
                className="mt-auto inline-block self-start rounded-md bg-accent px-[1.1rem] py-[0.55rem] text-sm font-semibold text-accent-text no-underline hover:opacity-90"
                href="/beta"
              >
                {t.joinBeta}
              </Link>
            </div>
            <div className="flex flex-col rounded-[10px] border border-border bg-surface p-5">
              <h3 className="mb-1 text-lg text-text">{t.buildTitle}</h3>
              <p className="mb-3 text-sm text-text-muted">{t.buildDescription}</p>
              <Link
                className="mt-auto inline-block self-start rounded-md bg-accent px-[1.1rem] py-[0.55rem] text-sm font-semibold text-accent-text no-underline hover:opacity-90"
                href="/developer"
              >
                {t.shareNeeds}
              </Link>
            </div>
          </div>
        </section>
        */}

        <section>
          <h2 className="mb-4 text-xl text-text">{t.statusHeading}</h2>
          <StatusList />
          <p className="mt-3 text-[0.85rem]">{t.statusNote}</p>
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.faqHeading}</h2>
          <Faq />
        </section>
      </main>

      <Footer />
    </>
  );
}
