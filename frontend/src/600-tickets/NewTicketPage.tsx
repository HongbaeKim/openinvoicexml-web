import { useState, type FormEvent, type JSX } from "react";
import { OwnerFields, readOwnerFields, RecoveryIdBox, useVisitorSession } from "./OwnerFields";
import { ownerDict } from "./owner.i18n";
import { Header } from "../100-layout/Header";
import { Footer } from "../100-layout/Footer";
import { useTranslation, usePageMeta } from "../000-core/i18n";
import { Link } from "../000-core/router";
import { submitTicket, type TicketCategory } from "../000-core/api";
import { CATEGORY_VALUES, ticketsDict } from "./tickets.i18n";

const FIELD_CLASS = "w-full rounded-md border border-border bg-bg px-[0.7rem] py-[0.6rem] text-text";
const LABEL_CLASS = "mb-[0.35rem] block text-[0.85rem] text-text-muted";
const TITLE_MAX = 150;
const MESSAGE_MAX = 4000;

type Message = { kind: "success" | "error"; text: string } | null;

function Required(): JSX.Element {
  return (
    <span aria-hidden="true" className="text-danger">
      *
    </span>
  );
}

export function NewTicketPage(): JSX.Element {
  const { t, lang } = useTranslation(ticketsDict);
  const { t: o } = useTranslation(ownerDict);
  const { session, refresh } = useVisitorSession();
  const [recoveryId, setRecoveryId] = useState<string | null>(null);
  usePageMeta({ title: t.newMetaTitle, description: t.metaDescription });

  const [title, setTitle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [message, setMessageText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Message>(null);

  function retryText(sec: number): string {
    if (sec >= 3600) return t.retryIn(t.hours(Math.ceil(sec / 3600)));
    return t.retryIn(t.minutes(Math.max(1, Math.ceil(sec / 60))));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setResult(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      display_name: displayName.trim(),
      title: title.trim(),
      category: (data.get("category") as TicketCategory | null) ?? "feedback",
      message: message.trim(),
      email: ((data.get("email") as string | null) ?? "").trim(),
      consent: data.get("consent") === "on",
      website: (data.get("website") as string | null) ?? "",
    };
    // 24: the management password only without a valid session (first post / signed out).
    const owner = readOwnerFields(data, session?.signedIn === true, o);
    if (!owner.ok) {
      setResult({ kind: "error", text: owner.error });
      return;
    }
    if (payload.title.length < 5 || payload.message.length < 20) {
      setResult({ kind: "error", text: t.tooShort });
      return;
    }
    if (!payload.consent) {
      setResult({ kind: "error", text: t.consentRequired });
      return;
    }

    setSubmitting(true);
    try {
      const { status, body } = await submitTicket({ ...payload, password: owner.password, remember: owner.remember });
      if (status === 201) {
        // Only a successful submission clears the form; on any error the typed text stays.
        form.reset();
        setTitle("");
        setDisplayName("");
        setMessageText("");
        setResult({ kind: "success", text: t.success });
        if (typeof body.recovery_id === "string") setRecoveryId(body.recovery_id);
        refresh();
      } else if (status === 401 && body.error === "session_expired") {
        refresh(); // the password fields appear; the typed text stays
        setResult({ kind: "error", text: o.sessionExpired });
      } else if (status === 503) {
        setResult({ kind: "error", text: o.busy });
      } else if (status === 429) {
        const fromServer = body.message?.[lang];
        const text = fromServer || t.rateLimited[body.limit ?? ""] || t.rateLimited.default!;
        const retry = typeof body.retryAfterSec === "number" ? ` ${retryText(body.retryAfterSec)}` : "";
        setResult({ kind: "error", text: `${text}${retry}` });
      } else {
        const text =
          body.error === "invalid email"
            ? t.invalidEmail
            : body.error === "consent is required"
              ? t.consentRequired
              : body.error === "too_short"
                ? t.tooShort
                : body.error === "invalid_name"
                  ? t.invalidName
                  : body.error === "reserved_name"
                    ? t.reservedName
                    : body.error === "password_required"
                      ? o.passwordRequired
                      : body.error === "password_invalid"
                        ? o.passwordTooShort
                        : t.genericError;
        setResult({ kind: "error", text });
      }
    } catch {
      setResult({ kind: "error", text: t.networkError });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-[720px] space-y-8 px-5 pt-12 pb-20">
        <Link className="text-sm text-accent no-underline hover:underline" href="/feedback">
          {t.backToList}
        </Link>
        <section>
          <h1 className="mb-3 text-[2.1rem] leading-[1.25] text-text">{t.newHeading}</h1>
          <p className="rounded-md border border-border bg-surface p-4 text-sm text-text">{t.publicNotice}</p>
        </section>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-[10px] border border-border bg-surface p-5"
        >
          <div className="mb-4">
            <label className={LABEL_CLASS} htmlFor="ticket-title">
              <Required /> {t.titleLabel}
            </label>
            <input
              className={FIELD_CLASS}
              id="ticket-title"
              name="title"
              type="text"
              required
              minLength={5}
              maxLength={TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <p className="mt-1 mb-0 text-right text-xs text-text-muted">
              {title.length}/{TITLE_MAX}
            </p>
          </div>

          <fieldset className="mb-4 border-0 p-0">
            <legend className={LABEL_CLASS}>
              <Required /> {t.categoryLabel}
            </legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {CATEGORY_VALUES.map((c, i) => (
                <label key={c} className="flex items-center gap-2 text-sm text-text">
                  <input type="radio" name="category" value={c} defaultChecked={i === 0} required />
                  {t.categories[c]}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mb-4">
            <label className={LABEL_CLASS} htmlFor="ticket-message">
              <Required /> {t.messageLabel}
            </label>
            <textarea
              className={`${FIELD_CLASS} min-h-[10rem] resize-y`}
              id="ticket-message"
              name="message"
              required
              minLength={20}
              maxLength={MESSAGE_MAX}
              value={message}
              onChange={(e) => setMessageText(e.target.value)}
            />
            <p className="mt-1 mb-0 text-right text-xs text-text-muted">
              {message.length}/{MESSAGE_MAX}
            </p>
          </div>


          <div className="mb-4">
            <label className={LABEL_CLASS} htmlFor="ticket-name">
              {t.nameLabel}
            </label>
            <input
              className={FIELD_CLASS}
              id="ticket-name"
              name="display_name"
              type="text"
              maxLength={30}
              autoComplete="nickname"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <p className="mt-1 mb-0 flex justify-between gap-3 text-xs text-text-muted">
              <span>{t.nameHint}</span>
              <span>{displayName.length}/30</span>
            </p>
          </div>

          <div className="mb-4">
            <label className={LABEL_CLASS} htmlFor="ticket-email">
              <Required /> {t.emailLabel}
            </label>
            <input
              className={FIELD_CLASS}
              id="ticket-email"
              name="email"
              type="email"
              required
              maxLength={320}
              autoComplete="email"
            />
            <p className="mt-1 mb-0 text-xs text-text-muted">{t.emailHint}</p>
          </div>

          {/* Honeypot: hidden from real users via CSS. Bots that fill every field trip this; the server answers as
              usual without storing anything. */}
          <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
            <label htmlFor="ticket-website">Website</label>
            <input type="text" id="ticket-website" name="website" tabIndex={-1} autoComplete="off" />
          </div>

          <OwnerFields idPrefix="ticket" session={session} onForget={refresh} />

          <div className="mb-4 flex items-start gap-2">
            <input className="mt-[0.2rem]" type="checkbox" id="ticket-consent" name="consent" />
            <label htmlFor="ticket-consent" className="text-sm text-text">
              <Required /> {t.consent.before}
              <Link className="text-accent no-underline hover:underline" href="/privacy">
                {t.consent.linkText}
              </Link>
              {t.consent.after}
              {o.consentCookie}
            </label>
          </div>

          <p className="mb-4 text-xs text-text-muted">{t.mandatoryLegend}</p>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-accent px-[1.4rem] py-[0.7rem] font-semibold text-accent-text disabled:cursor-not-allowed disabled:opacity-60"
          >
            {t.submit}
          </button>
          {result && (
            <p
              className={`mt-[0.9rem] text-sm ${result.kind === "success" ? "text-done" : "text-danger"}`}
              role="status"
            >
              {result.text}
            </p>
          )}
          {recoveryId && <RecoveryIdBox recoveryId={recoveryId} />}
        </form>
      </main>
      <Footer />
    </>
  );
}
