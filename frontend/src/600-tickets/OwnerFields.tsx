import { useCallback, useEffect, useState, type JSX } from "react";
import { useTranslation } from "../000-core/i18n";
import { Link } from "../000-core/router";
import { fetchSession, ownerCall, type SessionState } from "../000-core/api";
import { ownerDict } from "./owner.i18n";

const FIELD_CLASS = "w-full rounded-md border border-border bg-bg px-[0.7rem] py-[0.6rem] text-text";
const LABEL_CLASS = "mb-[0.35rem] block text-[0.85rem] text-text-muted";
export const PASSWORD_MIN = 12;

/** 24: this browser's session state (from the server; the HttpOnly cookie is never readable here). */
export function useVisitorSession(): { session: SessionState | null; refresh: () => void } {
  const [session, setSession] = useState<SessionState | null>(null);
  const refresh = useCallback(() => {
    fetchSession()
      .then(setSession)
      .catch(() => setSession({ signedIn: false }));
  }, []);
  useEffect(refresh, [refresh]);
  return { session, refresh };
}

/**
 * 24: without a valid session: set the management password (once) + remember choice.
 * With one: a short "signed in" note and "Forget this device". Field names: password, password_confirm, remember.
 */
export function OwnerFields({
  idPrefix,
  session,
  onForget,
}: {
  idPrefix: string;
  session: SessionState | null;
  onForget: () => void;
}): JSX.Element | null {
  const { t } = useTranslation(ownerDict);
  const [visible, setVisible] = useState(false);
  if (session === null) return null; // still loading

  if (session.signedIn) {
    return (
      <p className="mb-4 rounded-md border border-border bg-bg p-3 text-sm text-text">
        {t.signedInNotice}{" "}
        <button
          type="button"
          className="bg-transparent p-0 text-accent hover:underline"
          onClick={() => {
            void ownerCall("POST", "/api/tickets/session/logout", {}).finally(onForget);
          }}
        >
          {t.forgetDevice}
        </button>
      </p>
    );
  }

  const type = visible ? "text" : "password";
  return (
    <fieldset className="mb-4 rounded-md border border-border p-3">
      <legend className="px-1 text-[0.85rem] text-text-muted">{t.setPassword}</legend>
      <ul className="mt-0 mb-3 list-disc space-y-1 pl-5 text-xs text-text-muted">
        {t.passwordNotes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <div className="mb-3">
        <label className={LABEL_CLASS} htmlFor={`${idPrefix}-password`}>
          <span aria-hidden="true" className="text-danger">*</span> {t.setPassword}
        </label>
        <div className="flex gap-2">
          <input
            className={FIELD_CLASS}
            id={`${idPrefix}-password`}
            name="password"
            type={type}
            required
            minLength={PASSWORD_MIN}
            maxLength={128}
            autoComplete="new-password"
          />
          <button
            type="button"
            className="flex-none rounded-md border border-border bg-transparent px-3 text-sm text-text"
            aria-pressed={visible}
            onClick={() => setVisible((v) => !v)}
          >
            {visible ? t.hide : t.show}
          </button>
        </div>
      </div>
      <div className="mb-3">
        <label className={LABEL_CLASS} htmlFor={`${idPrefix}-password-confirm`}>
          <span aria-hidden="true" className="text-danger">*</span> {t.confirmPassword}
        </label>
        <input
          className={FIELD_CLASS}
          id={`${idPrefix}-password-confirm`}
          name="password_confirm"
          type={type}
          required
          minLength={PASSWORD_MIN}
          maxLength={128}
          autoComplete="new-password"
        />
      </div>
      <div className="mb-2 flex items-start gap-2">
        <input className="mt-[0.2rem]" type="checkbox" id={`${idPrefix}-remember`} name="remember" />
        <label htmlFor={`${idPrefix}-remember`} className="text-sm text-text">
          {t.remember}
          <span className="block text-xs text-text-muted">{t.rememberHint}</span>
        </label>
      </div>
      <p className="m-0 text-xs text-text-muted">
        {t.haveRecoveryId}{" "}
        <Link className="text-accent no-underline hover:underline" href="/feedback/mine">
          {t.signInLink}
        </Link>
      </p>
    </fieldset>
  );
}

/** Password fields → { password, remember } or an error text; null fields when signed in. */
export function readOwnerFields(
  data: FormData,
  signedIn: boolean,
  t: (typeof ownerDict)["de"],
): { ok: true; password?: string; remember?: boolean } | { ok: false; error: string } {
  if (signedIn) return { ok: true };
  const password = String(data.get("password") ?? "");
  if ([...password].length < PASSWORD_MIN) return { ok: false, error: t.passwordTooShort };
  if (password !== String(data.get("password_confirm") ?? "")) return { ok: false, error: t.passwordMismatch };
  return { ok: true, password, remember: data.get("remember") === "on" };
}

/** Shown once after the first post: the recovery ID, with a copy button. */
export function RecoveryIdBox({ recoveryId }: { recoveryId: string }): JSX.Element {
  const { t } = useTranslation(ownerDict);
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-4 rounded-[10px] border-2 border-accent bg-surface p-4" role="alert">
      <p className="mt-0 mb-2 font-semibold text-text">{t.recoveryTitle}</p>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <code className="rounded bg-bg px-2 py-1 text-base tracking-wider break-all text-text select-all">{recoveryId}</code>
        <button
          type="button"
          className="rounded-md border border-border bg-transparent px-3 py-1 text-sm text-text"
          onClick={() => {
            void navigator.clipboard?.writeText(recoveryId).then(() => setCopied(true));
          }}
        >
          {copied ? t.copied : t.copy}
        </button>
      </div>
      <p className="m-0 text-sm text-text-muted">{t.recoveryText}</p>
    </div>
  );
}
