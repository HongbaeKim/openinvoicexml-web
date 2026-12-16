import { useEffect, useState, type JSX } from "react";
import { Header } from "../100-layout/Header";
import { Footer } from "../100-layout/Footer";
import { useTranslation, usePageMeta } from "../000-core/i18n";
import { Link } from "../000-core/router";
import { fetchComments, fetchOwnMarks, fetchTicket, type Ticket, type TicketComment } from "../000-core/api";
import { ownerDict } from "./owner.i18n";
import { ReplyForm } from "./ReplyForm";
import { ticketsDict } from "./tickets.i18n";

const BADGE_CLASS = "rounded-full bg-border px-[0.55rem] py-[0.15rem] text-xs whitespace-nowrap text-text-muted";
// Submitted text is rendered as plain text only: React escapes it, no HTML/Markdown, no clickable links.
const TEXT_CLASS = "m-0 whitespace-pre-wrap break-words text-text";

function ticketIdFromPath(): number {
  const match = /^\/feedback\/(\d+)\/?$/.exec(window.location.pathname);
  return match ? Number(match[1]) : NaN;
}

export function TicketPage(): JSX.Element {
  const { t } = useTranslation(ticketsDict);
  const { t: o } = useTranslation(ownerDict);
  const [own, setOwn] = useState<{ ticket: boolean; comments: number[] }>({ ticket: false, comments: [] });
  const [ticket, setTicket] = useState<Ticket | null | undefined>(undefined); // undefined = loading, null = 404
  const [error, setError] = useState(false);
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [commentPage, setCommentPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [closed, setClosed] = useState(false);
  const [exhausted, setExhausted] = useState(false); // a page came back empty (e.g. replies deleted meanwhile)

  usePageMeta({
    title: ticket ? `${ticket.title} — openinvoicexml` : ticket === null ? t.notFoundHeading : t.metaTitle,
    description: ticket ? ticket.message.slice(0, 160) : t.metaDescription,
  });

  useEffect(() => {
    const id = ticketIdFromPath();
    if (!Number.isSafeInteger(id) || id < 1) {
      setTicket(null);
      return;
    }
    let cancelled = false;
    fetchTicket(id)
      .then((result) => {
        if (cancelled) return;
        setTicket(result);
        setComments(result?.comments ?? []);
        setClosed(result?.status === "closed" || result?.deleted === true);
        if (result) {
          fetchOwnMarks(result.id)
            .then((marks) => !cancelled && setOwn(marks))
            .catch(() => {});
        }
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const dateFormat = new Intl.DateTimeFormat(t.locale, { dateStyle: "medium" });

  // "Load more": replies beyond the first page (100 per page, oldest first).
  async function loadMore(): Promise<void> {
    if (!ticket) return;
    setLoadingMore(true);
    try {
      const next = await fetchComments(ticket.id, commentPage + 1);
      if (!next || next.length === 0) setExhausted(true);
      if (next) {
        setComments((prev) => [...prev, ...next.filter((c) => !prev.some((p) => p.id === c.id))]);
        setCommentPage((p) => p + 1);
      }
    } catch {
      setError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-[720px] space-y-8 px-5 pt-12 pb-20">
        <Link className="text-sm text-accent no-underline hover:underline" href="/feedback">
          {t.backToList}
        </Link>

        {error && <p className="text-danger">{t.loadError}</p>}
        {!error && ticket === undefined && <p className="text-text-muted">{t.loading}</p>}

        {!error && ticket === null && (
          <section>
            <h1 className="mb-3 text-[2.1rem] leading-[1.25] text-text">{t.notFoundHeading}</h1>
            <p>{t.notFoundText}</p>
          </section>
        )}

        {!error && ticket && (
          <>
            <section>
              <h1 className="mb-3 text-[1.8rem] leading-[1.25] break-words text-text">
                {ticket.deleted ? o.tombstoneTitle : ticket.title}
              </h1>
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <span className={BADGE_CLASS}>{t.categories[ticket.category]}</span>
                <span className={BADGE_CLASS}>{t.statuses[ticket.status]}</span>
                <span className="text-xs break-words text-text-muted">
                  #{ticket.id} · {t.by(ticket.display_name ?? t.anonymous)} · {t.publishedOn}{" "}
                  {dateFormat.format(new Date(ticket.published_at))}
                  {ticket.edited_at && ` · ${o.edited}`}
                </span>
                {own.ticket && (
                  <Link className="rounded-full bg-done/15 px-[0.55rem] py-[0.15rem] text-xs text-done no-underline" href="/feedback/mine">
                    {o.yourTicket} · {o.manage}
                  </Link>
                )}
              </div>
              <div className="rounded-[10px] border border-border bg-surface p-5">
                <p className={TEXT_CLASS}>{ticket.deleted ? o.tombstoneText : ticket.message}</p>
              </div>
            </section>

            {ticket.answer && (
              <section>
                <h2 className="mb-1 text-xl text-text">{t.officialAnswer}</h2>
                {ticket.answered_at && (
                  <p className="mb-3 text-xs text-text-muted">
                    {dateFormat.format(new Date(ticket.answered_at))}
                  </p>
                )}
                <div className="rounded-[10px] border border-accent/40 bg-surface p-5">
                  <p className={TEXT_CLASS}>{ticket.answer}</p>
                </div>
              </section>
            )}

            <section>
              <h2 className="mb-1 text-xl text-text">{t.discussion(ticket.reply_count)}</h2>
              <p className="mt-0 mb-3 text-xs text-text-muted">{t.namesNotVerified}</p>
              {comments.length === 0 && <p className="text-text-muted">{t.noReplies}</p>}
              <ul className="m-0 list-none space-y-3 p-0">
                {comments.map((c) => (
                  <li
                    key={c.id}
                    className={`rounded-[10px] border bg-surface p-4 ${c.author === "admin" ? "border-accent/60" : "border-border"}`}
                  >
                    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-text-muted">
                      {c.author === "admin" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-accent px-[0.6rem] py-[0.15rem] font-semibold text-accent-text">
                          <svg viewBox="0 0 12 12" className="h-3 w-3 fill-none stroke-current stroke-2" aria-hidden="true">
                            <path d="M2.5 6.5l2.2 2.2L9.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          {t.officialReply}
                        </span>
                      ) : (
                        <span className="font-semibold break-all text-text">{c.display_name ?? t.anonymous}</span>
                      )}
                      <span>{dateFormat.format(new Date(c.created_at))}</span>
                      {c.edited_at && <span>· {o.edited}</span>}
                      {own.comments.includes(c.id) && (
                        <Link className="rounded-full bg-done/15 px-[0.55rem] py-[0.15rem] text-done no-underline" href="/feedback/mine">
                          {o.yourReply} · {o.manage}
                        </Link>
                      )}
                    </div>
                    <p className={TEXT_CLASS}>{c.message}</p>
                  </li>
                ))}
              </ul>
              {comments.length < ticket.reply_count && !exhausted && (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void loadMore()}
                  className="mt-3 bg-transparent p-0 text-sm text-accent disabled:text-text-muted"
                >
                  {loadingMore ? t.loading : t.loadMore}
                </button>
              )}
            </section>

            <section>
              {closed ? (
                <p className="rounded-md border border-border bg-surface p-4 text-sm text-text-muted">{t.replyClosed}</p>
              ) : (
                <ReplyForm ticketId={ticket.id} onClosed={() => setClosed(true)} />
              )}
            </section>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
