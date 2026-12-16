import { useEffect, useState, type JSX } from "react";
import { Header } from "../100-layout/Header";
import { Footer } from "../100-layout/Footer";
import { useTranslation, usePageMeta } from "../000-core/i18n";
import { Link } from "../000-core/router";
import { fetchTickets, type TicketList } from "../000-core/api";
import { CATEGORY_VALUES, MAX_PAGE, STATUS_VALUES, ticketsDict } from "./tickets.i18n";
import { ownerDict } from "./owner.i18n";

const FIELD_CLASS = "w-full rounded-md border border-border bg-bg px-[0.7rem] py-[0.55rem] text-text";
const LABEL_CLASS = "mb-[0.35rem] block text-[0.85rem] text-text-muted";
const BADGE_CLASS = "rounded-full bg-border px-[0.55rem] py-[0.15rem] text-xs whitespace-nowrap text-text-muted";

interface Filters {
  q: string;
  category: string;
  status: string;
  page: number;
}

function readFilters(): Filters {
  const p = new URLSearchParams(window.location.search);
  const page = Number(p.get("page"));
  return {
    q: (p.get("q") ?? "").slice(0, 100),
    category: CATEGORY_VALUES.includes(p.get("category") as never) ? (p.get("category") as string) : "",
    status: STATUS_VALUES.includes(p.get("status") as never) ? (p.get("status") as string) : "",
    page: Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1,
  };
}

function toParams(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.category) p.set("category", f.category);
  if (f.status) p.set("status", f.status);
  if (f.page > 1) p.set("page", String(f.page));
  return p;
}

export function TicketsPage(): JSX.Element {
  const { t } = useTranslation(ticketsDict);
  const { t: o } = useTranslation(ownerDict);
  usePageMeta({ title: t.metaTitle, description: t.metaDescription });

  const [filters, setFilters] = useState<Filters>(readFilters);
  const [query, setQuery] = useState<Filters>(filters); // filters after the search debounce
  const [data, setData] = useState<TicketList | null>(null);
  const [error, setError] = useState(false);

  // Debounce typing in the search box (300 ms), so typing doesn't hit the read rate limit.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(filters), filters.q === query.q ? 0 : 300);
    return () => clearTimeout(timer);
  }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const params = toParams(query);
    const search = params.toString();
    window.history.replaceState(null, "", `/feedback${search ? `?${search}` : ""}`);
    let cancelled = false;
    setError(false);
    fetchTickets(params)
      .then((list) => !cancelled && setData(list))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [query]);

  const update = (patch: Partial<Filters>): void => setFilters((f) => ({ ...f, page: 1, ...patch }));
  const pages = data ? Math.min(MAX_PAGE, Math.max(1, Math.ceil(data.total / data.pageSize))) : 1;
  const dateFormat = new Intl.DateTimeFormat(t.locale, { dateStyle: "medium" });

  return (
    <>
      <Header />
      <main className="mx-auto max-w-[720px] space-y-8 px-5 pt-12 pb-20">
        <section>
          <h1 className="mb-3 text-[2.1rem] leading-[1.25] text-text">{t.heading}</h1>
          <p className="mb-5 text-[1.05rem] text-text">{t.intro}</p>
          <Link
            className="inline-block rounded-md bg-accent px-[1.1rem] py-[0.55rem] text-sm font-semibold text-accent-text no-underline hover:opacity-90"
            href="/feedback/new"
          >
            {t.newTicket}
          </Link>{" "}
          <Link className="ml-3 text-sm text-accent no-underline hover:underline" href="/feedback/mine">
            {o.myPostsLink}
          </Link>
        </section>

        <section className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <div>
            <label className={LABEL_CLASS} htmlFor="tickets-q">
              {t.searchLabel}
            </label>
            <input
              className={FIELD_CLASS}
              id="tickets-q"
              type="search"
              maxLength={100}
              placeholder={t.searchPlaceholder}
              value={filters.q}
              onChange={(e) => update({ q: e.target.value })}
            />
          </div>
          <div>
            <label className={LABEL_CLASS} htmlFor="tickets-category">
              {t.categoryLabel}
            </label>
            <select
              className={FIELD_CLASS}
              id="tickets-category"
              value={filters.category}
              onChange={(e) => update({ category: e.target.value })}
            >
              <option value="">{t.all}</option>
              {CATEGORY_VALUES.map((c) => (
                <option key={c} value={c}>
                  {t.categories[c]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS} htmlFor="tickets-status">
              {t.statusLabel}
            </label>
            <select
              className={FIELD_CLASS}
              id="tickets-status"
              value={filters.status}
              onChange={(e) => update({ status: e.target.value })}
            >
              <option value="">{t.all}</option>
              {STATUS_VALUES.map((s) => (
                <option key={s} value={s}>
                  {t.statuses[s]}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section aria-live="polite">
          {error && <p className="text-danger">{t.loadError}</p>}
          {!error && !data && <p className="text-text-muted">{t.loading}</p>}
          {!error && data && data.items.length === 0 && <p className="text-text-muted">{t.empty}</p>}
          {!error && data && data.items.length > 0 && (
            <ul className="m-0 list-none divide-y divide-border rounded-[10px] border border-border bg-surface p-0">
              {data.items.map((item) => (
                <li key={item.id} className="px-5 py-4">
                  <Link
                    className="font-semibold break-words text-text no-underline hover:underline"
                    href={`/feedback/${item.id}`}
                  >
                    {item.deleted ? o.tombstoneTitle : item.title}
                  </Link>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className={BADGE_CLASS}>{t.categories[item.category]}</span>
                    <span className={BADGE_CLASS}>{t.statuses[item.status]}</span>
                    {item.answered && <span className="text-xs text-done">✓ {t.answered}</span>}
                    {item.reply_count > 0 && (
                      <span className="text-xs text-text-muted">💬 {t.replies(item.reply_count)}</span>
                    )}
                    <span className="text-xs break-words text-text-muted">
                      #{item.id} · {t.by(item.display_name ?? t.anonymous)} ·{" "}
                      {dateFormat.format(new Date(item.published_at))}
                    </span>
                  </div>
                  <p className="mt-2 mb-0 text-sm break-words text-text-muted">{item.deleted ? o.tombstoneText : item.excerpt}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {data && pages > 1 && (
          <nav className="flex items-center justify-between text-sm">
            <button
              type="button"
              className="bg-transparent p-0 text-accent disabled:cursor-default disabled:text-text-muted"
              disabled={query.page <= 1}
              onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
            >
              {t.previous}
            </button>
            <span className="text-text-muted">{t.pageOf(query.page, pages)}</span>
            <button
              type="button"
              className="bg-transparent p-0 text-accent disabled:cursor-default disabled:text-text-muted"
              disabled={query.page >= pages}
              onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
            >
              {t.next}
            </button>
          </nav>
        )}
      </main>
      <Footer />
    </>
  );
}
