import { useState, type FormEvent, type JSX } from "react";
import { OwnerFields, readOwnerFields, RecoveryIdBox, useVisitorSession } from "./OwnerFields";
import { ownerDict } from "./owner.i18n";
import { useTranslation } from "../000-core/i18n";
import { Link } from "../000-core/router";
import { submitComment } from "../000-core/api";
import { ticketsDict } from "./tickets.i18n";

const FIELD_CLASS = "w-full rounded-md border border-border bg-bg px-[0.7rem] py-[0.6rem] text-text";
const LABEL_CLASS = "mb-[0.35rem] block text-[0.85rem] text-text-muted";
const MESSAGE_MAX = 2000;

type Message = { kind: "success" | "error"; text: string } | null;

/** 22: public reply to a published, not closed ticket. Pending until approved; email private; consent required. */
export function ReplyForm({ ticketId, onClosed }: { ticketId: number; onClosed: () => void }): JSX.Element {
  const { t, lang } = useTranslation(ticketsDict);
  const { t: o } = useTranslation(ownerDict);
  const { session, refresh } = useVisitorSession();
  const [recoveryId, setRecoveryId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [displayName, setDisplayName] = useState("");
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
      message: message.trim(),
      display_name: displayName.trim(),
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
    if (payload.message.length < 2) {
      setResult({ kind: "error", text: t.replyTooShort });
      return;
    }
    if (!payload.consent) {
      setResult({ kind: "error", text: t.consentRequired });
      return;
    }

    setSubmitting(true);
    try {
      const { status, body } = await submitComment(ticketId, { ...payload, password: owner.password, remember: owner.remember });
      if (status === 201) {
        form.reset();
        setMessage("");
        setDisplayName("");
        setResult({ kind: "success", text: t.replySuccess });
        if (typeof body.recovery_id === "string") setRecoveryId(body.recovery_id);
        refresh();
      } else if (status === 409 && body.error === "ticket_closed") {
        onClosed();
      } else if (status === 401 && body.error === "session_expired") {
        refresh(); // the password fields appear; the typed text stays
        setResult({ kind: "error", text: o.sessionExpired });
      } else if (status === 503) {
        setResult({ kind: "error", text: o.busy });
      } else if (status === 429) {
        // nginx's per-minute answer talks about "tickets"; replies show their own text for it.
        const text =
          body.limit === "ip_minute"
            ? t.replyMinute
            : body.message?.[lang] || t.rateLimited[body.limit ?? ""] || t.rateLimited.default!;
        const retry = typeof body.retryAfterSec === "number" ? ` ${retryText(body.retryAfterSec)}` : "";
        setResult({ kind: "error", text: `${text}${retry}` });
      } else {
        const text =
          body.error === "invalid email"
            ? t.invalidEmail
            : body.error === "consent is required"
              ? t.consentRequired
              : body.error === "too_short"
                ? t.replyTooShort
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
    <form onSubmit={(e) => void handleSubmit(e)} className="rounded-[10px] border border-border bg-surface p-5">
      <h3 className="mt-0 mb-2 text-lg text-text">{t.replyHeading}</h3>
      <p className="mb-4 text-sm text-text-muted">{t.replyNotice}</p>

      <div className="mb-4">
        <label className={LABEL_CLASS} htmlFor="reply-message">
          <span aria-hidden="true" className="text-danger">*</span> {t.replyMessageLabel}
        </label>
        <textarea
          className={`${FIELD_CLASS} min-h-[6rem] resize-y`}
          id="reply-message"
          name="message"
          required
          minLength={2}
          maxLength={MESSAGE_MAX}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <p className="mt-1 mb-0 text-right text-xs text-text-muted">
          {message.length}/{MESSAGE_MAX}
        </p>
      </div>


      <div className="mb-4">
        <label className={LABEL_CLASS} htmlFor="reply-name">
          {t.nameLabel}
        </label>
        <input
          className={FIELD_CLASS}
          id="reply-name"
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
        <label className={LABEL_CLASS} htmlFor="reply-email">
          <span aria-hidden="true" className="text-danger">*</span> {t.emailLabel}
        </label>
        <input className={FIELD_CLASS} id="reply-email" name="email" type="email" required maxLength={320} autoComplete="email" />
        <p className="mt-1 mb-0 text-xs text-text-muted">{t.emailHint}</p>
      </div>

      {/* Honeypot: hidden from real users via CSS. */}
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="reply-website">Website</label>
        <input type="text" id="reply-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <OwnerFields idPrefix="reply" session={session} onForget={refresh} />

      <div className="mb-4 flex items-start gap-2">
        <input className="mt-[0.2rem]" type="checkbox" id="reply-consent" name="consent" required />
        <label htmlFor="reply-consent" className="text-sm text-text">
          <span aria-hidden="true" className="text-danger">*</span> {t.replyConsent.before}
          <Link className="text-accent no-underline hover:underline" href="/privacy">
            {t.replyConsent.linkText}
          </Link>
          {t.replyConsent.after}
              {o.consentCookie}
        </label>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-accent px-[1.4rem] py-[0.7rem] font-semibold text-accent-text disabled:cursor-not-allowed disabled:opacity-60"
      >
        {t.replySubmit}
      </button>
      {result && (
        <p className={`mt-[0.9rem] text-sm ${result.kind === "success" ? "text-done" : "text-danger"}`} role="status">
          {result.text}
        </p>
      )}
      {recoveryId && <RecoveryIdBox recoveryId={recoveryId} />}
    </form>
  );
}
