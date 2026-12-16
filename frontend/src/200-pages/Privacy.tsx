import type { JSX } from "react";
import { Header } from "../100-layout/Header";
import { Footer } from "../100-layout/Footer";
import { useTranslation, usePageMeta } from "../000-core/i18n";
import { privacyDict } from "./Privacy.i18n";
import { Link } from "../000-core/router";

export function Privacy(): JSX.Element {
  const { t } = useTranslation(privacyDict);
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
          <h2 className="mb-4 text-xl text-text">{t.whoResponsibleHeading}</h2>
          <p>
            {t.whoResponsible.before}
            <Link className="text-accent no-underline hover:underline" href="/impressum">
              {t.whoResponsible.linkText}
            </Link>{" "}
            {t.whoResponsible.after}{" "}
            <a
              className="text-accent no-underline hover:underline"
              href="mailto:contact@openinvoicexml.com"
            >
              {t.whoResponsible.email}
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.whatWeCollectHeading}</h2>
          <p className="mb-3">{t.betaSignup}</p>
          <p className="mb-3">{t.developerFeedback}</p>
          <p className="mb-3">{t.noAccounts}</p>
          <p>{t.voluntary}</p>
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.invoiceCheckHeading}</h2>
          {t.invoiceCheck.map((paragraph) => (
            <p key={paragraph} className="mb-3">
              {paragraph}
            </p>
          ))}
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.uploadCheckHeading}</h2>
          {t.uploadCheck.map((paragraph) => (
            <p key={paragraph} className="mb-3">
              {paragraph}
            </p>
          ))}
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.ticketsHeading}</h2>
          {t.tickets.map((paragraph) => (
            <p key={paragraph} className="mb-3">
              {paragraph}
            </p>
          ))}
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.whyHeading}</h2>
          <p>
            {t.why.before}
            <a
              className="text-accent no-underline hover:underline"
              href="mailto:contact@openinvoicexml.com"
            >
              {t.why.email}
            </a>
            {t.why.after}
          </p>
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.whereStoredHeading}</h2>
          <p>{t.whereStored}</p>
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.cloudflareHeading}</h2>
          {t.cloudflare.map((paragraph) => (
            <p key={paragraph} className="mb-3">
              {paragraph}
            </p>
          ))}
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.howLongHeading}</h2>
          <p>{t.howLong}</p>
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.serverLogsHeading}</h2>
          <p>{t.serverLogs}</p>
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.usageHeading}</h2>
          {t.usage.map((paragraph) => (
            <p key={paragraph} className="mb-3">
              {paragraph}
            </p>
          ))}
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.deviceHeading}</h2>
          <p>{t.device}</p>
        </section>

        <section>
          <h2 className="mb-4 text-xl text-text">{t.yourRightsHeading}</h2>
          <p>{t.rightsIntro}</p>
          <ul className="mb-4 list-disc space-y-1 pl-5 text-text-muted">
            {t.rights.map((right) => (
              <li key={right}>{right}</li>
            ))}
          </ul>
          <p className="mb-3">{t.automated}</p>
          <p>
            {t.exerciseRights.before}
            <a
              className="text-accent no-underline hover:underline"
              href="mailto:contact@openinvoicexml.com"
            >
              {t.exerciseRights.email}
            </a>
            {t.exerciseRights.after}
          </p>
        </section>
      </main>

      <Footer />
    </>
  );
}
