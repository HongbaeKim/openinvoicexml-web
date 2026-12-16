import { useCallback, useEffect, useState, type FormEvent, type JSX } from "react";
import { Header } from "../100-layout/Header";
import { Footer } from "../100-layout/Footer";
import { useTranslation, usePageMeta } from "../000-core/i18n";
import { Link } from "../000-core/router";
import { ownerCall, type OwnPage, type OwnReply, type OwnTicket } from "../000-core/api";
import { useVisitorSession } from "./OwnerFields";
import { ownerDict } from "./owner.i18n";
import { ticketsDict } from "./tickets.i18n";

// 24: "My posts". All content is plain text (React escaping). The session cookie is HttpOnly and never read here.

const FIELD = "w-full rounded-md border border-border bg-bg px-[0.7rem] py-[0.55rem] text-text";
const LABEL = "mb-[0.35rem] block text-[0.85rem] text-text-muted";
const BTN = "rounded-md border border-border bg-transparent px-3 py-1.5 text-sm text-text hover:border-accent";
const PRIMARY = "rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-text disabled:opacity-60";
const TEXT = "m-0 whitespace-pre-wrap break-words text-text";

type Note = { kind: "ok" | "error"; text: string } | null;

function NoteLine({ note }: { note: Note }): JSX.Element | null {
  if (!note) return null;
  return (
    <p className={`mt-2 mb-0 text-sm ${note.kind === "ok" ? "text-done" : "text-danger"}`} role="status">
      {note.text}
    </p>
  );
}

function PasswordInput({ id, name, label, autoComplete }: { id: string; name: string; label: string; autoComplete: string }) {
  const { t: o } = useTranslation(ownerDict);
  const [visible, setVisible] = useState(false);
  return (
    <div className="mb-3">
      <label className={LABEL} htmlFor={id}>
        {label}
      </label>
      <div className="flex gap-2">
        <input className={FIELD} id={id} name={name} type={visible ? "text" : "password"} required maxLength={128} autoComplete={autoComplete} />
        <button type="button" className={BTN} aria-pressed={visible} onClick={() => setVisible((v) => !v)}>
          {visible ? o.hide : o.show}
        </button>
      </div>
    </div>
  );
}

/** Common error texts of the ownership endpoints. */
function errorText(status: number, body: Record<string, unknown>, o: (typeof ownerDict)["de"], t: (typeof ticketsDict)["de"]): string {
  const e = body.error;
  if (status === 429) return o.tooManyAttempts;
  if (status === 503) return o.busy;
  if (e === "not_authorized") return o.notAuthorized;
  if (e === "password_invalid") return o.passwordTooShort;
  if (e === "invalid_name") return t.invalidName;
  if (e === "reserved_name") return t.reservedName;
  if (e === "too_short") return t.tooShort;
  if (e === "consent is required") return t.consentRequired;
  return o.genericError;
}

function SignInForm({ onSignedIn }: { onSignedIn: () => void }): JSX.Element {
  const { t: o } = useTranslation(ownerDict);
  const { t } = useTranslation(ticketsDict);
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setNote(null);
    try {
      const r = await ownerCall("POST", "/api/tickets/session/login", {
        recovery_id: String(data.get("recovery_id") ?? "").trim(),
        password: String(data.get("password") ?? ""),
        remember: data.get("remember") === "on",
      });
      if (r.status === 200) onSignedIn();
      else setNote({ kind: "error", text: errorText(r.status, r.body, o, t) });
    } catch {
      setNote({ kind: "error", text: t.networkError });
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="rounded-[10px] border border-border bg-surface p-5">
      <h2 className="mt-0 mb-2 text-xl text-text">{o.signInHeading}</h2>
      <p className="mt-0 mb-4 text-sm text-text-muted">{o.signInIntro}</p>
      <div className="mb-3">
        <label className={LABEL} htmlFor="mine-recovery">
          {o.recoveryIdLabel}
        </label>
        <input className={FIELD} id="mine-recovery" name="recovery_id" required maxLength={64} autoComplete="username" placeholder="OIX-XXXXX-XXXXX-XXXXX-XXXXX" />
      </div>
      <PasswordInput id="mine-password" name="password" label={o.passwordLabel} autoComplete="current-password" />
      <div className="mb-4 flex items-start gap-2">
        <input className="mt-[0.2rem]" type="checkbox" id="mine-remember" name="remember" />
        <label htmlFor="mine-remember" className="text-sm text-text">
          {o.remember}
          <span className="block text-xs text-text-muted">{o.rememberHint}</span>
        </label>
      </div>
      <button type="submit" className={PRIMARY} disabled={busy}>
        {o.signIn}
      </button>
      <NoteLine note={note} />
    </form>
  );
}

function EditForm({ kind, item, onDone, onCancel }: {
  kind: "ticket" | "reply";
  item: OwnTicket | OwnReply;
  onDone: () => void;
  onCancel: () => void;
}): JSX.Element {
  const { t: o } = useTranslation(ownerDict);
  const { t } = useTranslation(ticketsDict);
  const [note, setNote] = useState<Note>(null);
  const draftTitle = kind === "ticket" ? ((item as OwnTicket).pending_title ?? (item as OwnTicket).title) : "";
  async function submit(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (data.get("consent") !== "on") {
      setNote({ kind: "error", text: t.consentRequired });
      return;
    }
    const body: Record<string, unknown> = {
      message: String(data.get("message") ?? "").trim(),
      display_name: String(data.get("display_name") ?? "").trim(),
      consent: true,
    };
    if (kind === "ticket") body.title = String(data.get("title") ?? "").trim();
    const path = kind === "ticket" ? `/api/tickets/${item.id}/owner-edit` : `/api/tickets/replies/${item.id}/owner-edit`;
    try {
      const r = await ownerCall("POST", path, body);
      if (r.status === 200) onDone();
      else setNote({ kind: "error", text: errorText(r.status, r.body, o, t) });
    } catch {
      setNote({ kind: "error", text: t.networkError });
    }
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="mt-3 rounded-md border border-border bg-bg p-3">
      {kind === "ticket" && (
        <div className="mb-3">
          <label className={LABEL} htmlFor={`edit-title-${item.id}`}>{t.titleLabel}</label>
          <input className={FIELD} id={`edit-title-${item.id}`} name="title" defaultValue={draftTitle} required minLength={5} maxLength={150} />
        </div>
      )}
      <div className="mb-3">
        <label className={LABEL} htmlFor={`edit-msg-${kind}-${item.id}`}>{t.messageLabel}</label>
        <textarea
          className={`${FIELD} min-h-[7rem]`}
          id={`edit-msg-${kind}-${item.id}`}
          name="message"
          defaultValue={item.pending_message ?? item.message}
          required
          maxLength={kind === "ticket" ? 4000 : 2000}
        />
      </div>
      <div className="mb-3">
        <label className={LABEL} htmlFor={`edit-name-${kind}-${item.id}`}>{t.nameLabel}</label>
        <input className={FIELD} id={`edit-name-${kind}-${item.id}`} name="display_name" maxLength={30} defaultValue={item.pending_display_name ?? item.display_name ?? ""} />
      </div>
      <div className="mb-3 flex items-start gap-2">
        <input className="mt-[0.2rem]" type="checkbox" id={`edit-consent-${kind}-${item.id}`} name="consent" />
        <label htmlFor={`edit-consent-${kind}-${item.id}`} className="text-sm text-text">{o.editConsent}</label>
      </div>
      <div className="flex gap-2">
        <button type="submit" className={PRIMARY}>{o.save}</button>
        <button type="button" className={BTN} onClick={onCancel}>{o.cancel}</button>
      </div>
      <NoteLine note={note} />
    </form>
  );
}

function DeleteControl({ kind, id, onDone }: { kind: "ticket" | "reply"; id: number; onDone: (tombstone: boolean) => void }) {
  const { t: o } = useTranslation(ownerDict);
  const { t } = useTranslation(ticketsDict);
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [note, setNote] = useState<Note>(null);
  if (!open) {
    return (
      <button type="button" className={`${BTN} text-danger`} onClick={() => setOpen(true)}>
        {o.remove}
      </button>
    );
  }
  async function confirmDelete(): Promise<void> {
    if (!checked || !window.confirm(o.deleteConfirmDialog)) return;
    const path = kind === "ticket" ? `/api/tickets/${id}/owner-delete` : `/api/tickets/replies/${id}/owner-delete`;
    try {
      const r = await ownerCall("POST", path, { confirm: true });
      if (r.status === 200) onDone(r.body.status === "tombstone");
      else setNote({ kind: "error", text: errorText(r.status, r.body, o, t) });
    } catch {
      setNote({ kind: "error", text: t.networkError });
    }
  }
  return (
    <div className="mt-3 w-full rounded-md border border-danger/50 bg-bg p-3">
      {kind === "ticket" && <p className="mt-0 mb-2 text-xs text-text-muted">{o.deleteTicketNote}</p>}
      <label className="mb-2 flex items-start gap-2 text-sm text-text">
        <input className="mt-[0.2rem]" type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        {o.deleteConfirmCheck}
      </label>
      <div className="flex gap-2">
        <button type="button" className={`${BTN} text-danger`} disabled={!checked} onClick={() => void confirmDelete()}>
          {o.remove}
        </button>
        <button type="button" className={BTN} onClick={() => setOpen(false)}>{o.cancel}</button>
      </div>
      <NoteLine note={note} />
    </div>
  );
}

function ItemCard({ kind, item, reload, flash }: {
  kind: "ticket" | "reply";
  item: OwnTicket | OwnReply;
  reload: () => void;
  flash: (n: Note) => void;
}): JSX.Element {
  const { t: o } = useTranslation(ownerDict);
  const { t } = useTranslation(ticketsDict);
  const [editing, setEditing] = useState(false);
  const date = new Intl.DateTimeFormat(o.locale, { dateStyle: "medium" }).format(new Date(item.created_at));
  const reply = kind === "reply" ? (item as OwnReply) : null;
  const ticket = kind === "ticket" ? (item as OwnTicket) : null;
  const ticketLink = ticket ? ticket.id : reply!.ticket_id;
  const linkVisible = item.visibility === "published" && !(reply?.ticket_deleted);
  return (
    <li className="rounded-[10px] border border-border bg-surface p-4">
      <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-text-muted">
        <span className="rounded-full bg-border px-2 py-0.5">{o.status[item.visibility] ?? item.visibility}</span>
        {item.edit_pending && <span className="rounded-full bg-border px-2 py-0.5">{o.editPending}</span>}
        {item.edited_at && <span>{o.edited}</span>}
        <span>#{item.id} · {date}</span>
        {reply && <span className="break-words">{reply.ticket_deleted ? o.ticketDeleted : o.onTicket(reply.ticket_title)}</span>}
      </div>
      {ticket && <p className="mt-1 mb-1 font-semibold break-words text-text">{ticket.title}</p>}
      <p className={`${TEXT} text-sm`}>{item.message}</p>
      <p className="mt-1 mb-0 text-xs text-text-muted">{t.by(item.display_name ?? t.anonymous)}</p>
      {editing ? (
        <EditForm
          kind={kind}
          item={item}
          onCancel={() => setEditing(false)}
          onDone={() => {
            setEditing(false);
            flash({ kind: "ok", text: o.editSaved });
            reload();
          }}
        />
      ) : (
        <div className="mt-3 flex flex-wrap items-start gap-2">
          {linkVisible && (
            <Link className={`${BTN} no-underline`} href={`/feedback/${ticketLink}`}>/feedback/{ticketLink}</Link>
          )}
          <button type="button" className={BTN} onClick={() => setEditing(true)}>{o.edit}</button>
          <DeleteControl
            kind={kind}
            id={item.id}
            onDone={(tombstone) => {
              flash({ kind: "ok", text: tombstone ? o.deletedTombstone : o.deleted });
              reload();
            }}
          />
        </div>
      )}
    </li>
  );
}

// 24b: only the session line and one "Sign out" button (the other account actions stay in the backend, without UI).
function AccountSection({ remember, absoluteExpiresAt, onSignedOut }: {
  remember: boolean;
  absoluteExpiresAt?: string;
  onSignedOut: () => void;
}): JSX.Element {
  const { t: o } = useTranslation(ownerDict);
  const until = absoluteExpiresAt
    ? new Intl.DateTimeFormat(o.locale, { dateStyle: "medium" }).format(new Date(absoluteExpiresAt))
    : "";
  async function signOut(): Promise<void> {
    await ownerCall("POST", "/api/tickets/session/logout", {}).catch(() => null);
    onSignedOut();
  }
  return (
    <section className="space-y-3">
      <h2 className="mb-0 text-xl text-text">{o.accountHeading}</h2>
      <p className="m-0 text-sm text-text-muted">{remember ? o.signedInUntil(until) : o.browserSessionOnly}</p>
      <button type="button" className={BTN} onClick={() => void signOut()}>
        {o.forgetDevice}
      </button>
    </section>
  );
}

export function MinePage(): JSX.Element {
  const { t: o } = useTranslation(ownerDict);
  const { t } = useTranslation(ticketsDict);
  usePageMeta({ title: o.metaTitle, description: o.intro });
  const { session, refresh } = useVisitorSession();
  const [data, setData] = useState<OwnPage | null>(null);
  const [extraTickets, setExtraTickets] = useState<OwnTicket[]>([]);
  const [extraReplies, setExtraReplies] = useState<OwnReply[]>([]);
  const [page, setPage] = useState(1);
  const [flash, setFlash] = useState<Note>(null);

  const load = useCallback(async () => {
    const r = await ownerCall("GET", "/api/tickets/own?page=1").catch(() => null);
    if (r?.status === 200) {
      setData(r.body as unknown as OwnPage);
      setExtraTickets([]);
      setExtraReplies([]);
      setPage(1);
    } else if (r?.status === 401) {
      setData(null);
      refresh();
    }
  }, [refresh]);

  useEffect(() => {
    if (session?.signedIn) void load();
    else setData(null);
  }, [session, load]);

  async function loadMore(): Promise<void> {
    const r = await ownerCall("GET", `/api/tickets/own?page=${page + 1}`).catch(() => null);
    if (r?.status === 200) {
      const next = r.body as unknown as OwnPage;
      setExtraTickets((prev) => [...prev, ...next.tickets]);
      setExtraReplies((prev) => [...prev, ...next.comments]);
      setPage((p) => p + 1);
    }
  }

  const tickets = data ? [...data.tickets, ...extraTickets] : [];
  const replies = data ? [...data.comments, ...extraReplies] : [];
  const more = data !== null && (tickets.length < data.totalTickets || replies.length < data.totalComments);

  return (
    <>
      <Header />
      <main className="mx-auto max-w-[720px] space-y-8 px-5 pt-12 pb-20">
        <Link className="text-sm text-accent no-underline hover:underline" href="/feedback">
          {t.backToList}
        </Link>
        <section>
          <h1 className="mb-3 text-[2.1rem] leading-[1.25] text-text">{o.heading}</h1>
          <p className="m-0 text-[1.05rem] text-text">{o.intro}</p>
          <NoteLine note={flash} />
        </section>

        {session === null && <p className="text-text-muted">{t.loading}</p>}
        {session && !session.signedIn && (
          <>
            <SignInForm onSignedIn={refresh} />
            <p className="m-0 text-sm text-text-muted">{o.forgotCredentials}</p>
          </>
        )}

        {session?.signedIn && (
          <>
            <section>
              <h2 className="mb-3 text-xl text-text">{o.yourTickets}</h2>
              {tickets.length === 0 && <p className="text-text-muted">{o.none}</p>}
              <ul className="m-0 list-none space-y-3 p-0">
                {tickets.map((item) => (
                  <ItemCard key={`t${item.id}`} kind="ticket" item={item} reload={() => void load()} flash={setFlash} />
                ))}
              </ul>
            </section>
            <section>
              <h2 className="mb-3 text-xl text-text">{o.yourReplies}</h2>
              {replies.length === 0 && <p className="text-text-muted">{o.none}</p>}
              <ul className="m-0 list-none space-y-3 p-0">
                {replies.map((item) => (
                  <ItemCard key={`c${item.id}`} kind="reply" item={item} reload={() => void load()} flash={setFlash} />
                ))}
              </ul>
            </section>
            {more && (
              <button type="button" className={BTN} onClick={() => void loadMore()}>
                {o.loadMore}
              </button>
            )}
            <AccountSection
              remember={session.remember === true}
              absoluteExpiresAt={session.absoluteExpiresAt}
              onSignedOut={() => {
                setFlash({ kind: "ok", text: o.signedOutDone });
                refresh();
              }}
            />
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
