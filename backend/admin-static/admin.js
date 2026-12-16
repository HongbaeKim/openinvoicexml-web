// Private ticket admin (21, replies 22). Plain JS, no framework, no external code. All ticket and reply content is
// inserted with textContent, never innerHTML. The token lives only in this tab's sessionStorage and is sent as a header.
//
// Lock safety: every request belongs to a "session". Lock increments the session and aborts all requests in flight;
// a response from an older session is discarded before anything is rendered, so private data can't reappear after
// Lock.
"use strict";

const TOKEN_KEY = "oix-admin-token";
const PUBLIC_SITE = "https://openinvoicexml.com";
const $ = (id) => document.getElementById(id);
const FILTERS = ["visibility", "status", "category"];

let token = "";
let page = 1;
let selectedId = null;
let searchTimer = null;
let session = 0;
let visitorFilter = null; // 24: show only tickets of one visitor
let controller = new AbortController();

class Stale extends Error {} // a response that arrived after Lock (or a 401): never rendered, never shown

function readToken() {
  try { return sessionStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; }
}
function storeToken(value) {
  try { value ? sessionStorage.setItem(TOKEN_KEY, value) : sessionStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
}

function show(text, kind) {
  const el = $("message");
  el.textContent = text || "";
  el.className = kind || "";
}

function report(e) {
  if (e instanceof Stale || (e && e.name === "AbortError")) return;
  const text = {
    no_consent: "This has no consent and cannot be published.",
    not_own_reply: "Only your own (admin) replies can be edited.",
    admin_reply: "Admin replies are always published; approve/reject is for public replies.",
    no_pending_edit: "There is no pending edit (anymore).",
    draft_changed: "The visitor saved a newer edit in the meantime. The page was reloaded – please review it again.",
    deleted_by_author: "This ticket was deleted by its author and cannot be reopened.",
    confirm_mismatch: "Not deleted: the number did not match.",
  }[e.message];
  show(text || e.message, "error");
}

async function api(method, path, body) {
  const mySession = session;
  const res = await fetch(path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    credentials: "omit",
    cache: "no-store",
    signal: controller.signal,
  });
  const data = await res.json().catch(() => ({}));
  if (mySession !== session) throw new Stale("locked");
  if (res.status === 401) {
    lock("The token was not accepted.");
    throw new Stale("unauthorized");
  }
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function fmt(ts) {
  return ts ? new Date(ts).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—";
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(label, onClick, className) {
  const b = el("button", label, className);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

async function loadList() {
  const params = new URLSearchParams();
  const q = $("q").value.trim();
  if (q) params.set("q", q);
  for (const key of FILTERS) if ($(key).value) params.set(key, $(key).value);
  if ($("pending-replies").checked) params.set("pending_replies", "true");
  if ($("edit-pending").checked) params.set("edit_pending", "true");
  if (visitorFilter !== null) params.set("visitor", String(visitorFilter));
  $("visitor-filter").hidden = visitorFilter === null;
  $("visitor-filter").textContent = visitorFilter === null ? "" : `Visitor #${visitorFilter} ×`;
  if (page > 1) params.set("page", String(page));
  const data = await api("GET", `/admin/api/tickets?${params}`);

  const rows = $("rows");
  rows.replaceChildren();
  for (const t of data.items) {
    const tr = document.createElement("tr");
    if (t.visibility === "pending") tr.classList.add("pending");
    if (t.id === selectedId) tr.classList.add("selected");
    const replyEdits = t.pending_reply_edits ? ` · ${t.pending_reply_edits} edit` : "";
    const replies = el("td", `${t.replies}${t.pending_replies ? ` · ${t.pending_replies} pending` : ""}${replyEdits}`);
    if (t.pending_replies || t.pending_reply_edits) replies.classList.add("has-pending");
    const marks = `${t.edit_pending ? " ✎ edit pending" : ""}${t.owner_deleted_at ? " (deleted by author)" : ""}`;
    tr.append(el("td", String(t.id)), el("td", fmt(t.created_at)), el("td", t.visibility),
      el("td", t.status + (t.answered ? " ✓" : "")), el("td", t.category), el("td", t.title + marks),
      el("td", t.display_name || "(anonymous)"), el("td", t.email || "(deleted)"), replies);
    tr.addEventListener("click", () => {
      selectedId = t.id;
      loadDetail().catch(report);
      loadList().catch(report);
    });
    rows.append(tr);
  }
  const c = data.counts || {};
  $("counts").textContent =
    `pending ${c.pending || 0} · published ${c.published || 0} · rejected ${c.rejected || 0} · pending replies ${c.pending_replies || 0} · pending edits ${c.pending_edits || 0}`;
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  $("pageinfo").textContent = `Page ${data.page} of ${pages} (${data.total})`;
  $("prev").disabled = page <= 1;
  $("next").disabled = page >= Math.min(pages, 100);
}

function renderComment(c) {
  const box = el("div", undefined, `comment ${c.author} ${c.visibility}`);
  const who = c.author === "admin"
    ? "OpenInvoiceXML (admin)"
    : `Public · ${c.display_name || "(anonymous)"} · ${c.email || "(email deleted)"}`;
  const consent = c.author === "public" ? ` · consent ${c.consent ? "yes" : "NO"}` : "";
  const visitor = c.visitor_id ? ` · visitor #${c.visitor_id}` : "";
  const edited = c.edited_at ? ` · edited ${fmt(c.edited_at)}` : "";
  box.append(el("div", `#${c.id} · ${who} · ${c.visibility}${consent}${visitor} · ${fmt(c.created_at)}${edited}`, "meta"));
  const text = el("p", c.message, "text");
  box.append(text);
  if (c.edit_submitted_at) {
    const draft = el("div", undefined, "draft");
    draft.append(
      el("div", `Proposed edit (${fmt(c.edit_submitted_at)}), name: ${c.pending_display_name || "(anonymous)"}`, "label"),
      el("p", c.pending_message, "text"),
    );
    const da = el("div", undefined, "actions");
    da.append(
      button("Approve edit", () => act("POST", `/admin/api/comments/${c.id}/approve-edit`, { submitted_at: c.edit_submitted_at }, `Edit of reply #${c.id} approved.`)),
      button("Reject edit", () => act("POST", `/admin/api/comments/${c.id}/reject-edit`, { submitted_at: c.edit_submitted_at }, `Edit of reply #${c.id} rejected.`)),
    );
    draft.append(da);
    box.append(draft);
  }

  const actions = el("div", undefined, "actions");
  if (c.author === "public") {
    actions.append(
      button("Approve", () => act("POST", `/admin/api/comments/${c.id}/approve`, undefined, `Reply #${c.id} approved.`)),
      button("Reject", () => act("POST", `/admin/api/comments/${c.id}/reject`, undefined, `Reply #${c.id} rejected.`)),
    );
    if (c.display_name) {
      actions.append(button("Clear name", () =>
        act("POST", `/admin/api/comments/${c.id}/clear-name`, undefined, `Name of reply #${c.id} cleared.`)));
    }
  } else {
    actions.append(button("Edit", () => {
      const area = el("textarea");
      area.maxLength = 2000;
      area.rows = 4;
      area.value = c.message;
      const save = button("Save", () =>
        act("PUT", `/admin/api/comments/${c.id}`, { message: area.value }, `Reply #${c.id} saved.`));
      const cancel = button("Cancel", () => loadDetail().catch(report));
      text.replaceWith(area);
      actions.replaceChildren(save, cancel);
    }));
  }
  actions.append(button("Delete…", () => {
    const typed = window.prompt(`Permanently delete reply #${c.id}? This cannot be undone.\nType the reply number to confirm:`);
    if (typed === null) return;
    if (typed.trim() !== String(c.id)) { show("Not deleted: the number did not match.", "error"); return; }
    act("DELETE", `/admin/api/comments/${c.id}`, { confirmId: c.id }, `Reply #${c.id} deleted.`);
  }, "danger"));
  box.append(actions);
  return box;
}

async function loadDetail() {
  if (selectedId === null) { $("detail").hidden = true; return; }
  const id = selectedId;
  const [t, d] = await Promise.all([
    api("GET", `/admin/api/tickets/${id}`),
    api("GET", `/admin/api/tickets/${id}/comments`),
  ]);
  if (id !== selectedId) return; // another ticket was selected meanwhile
  $("detail").hidden = false;
  $("d-title").textContent = `#${t.id} ${t.title}`;
  const meta = $("d-meta");
  meta.replaceChildren();
  const pairs = [
    ["Display name", t.display_name || "(anonymous)"],
    ["Email", t.email || "(deleted by retention)"],
    ["Consent", t.consent ? "yes" : "NO — cannot be published"],
    ["Visibility", t.visibility],
    ["Status", t.status],
    ["Category", t.category],
    ["Created", fmt(t.created_at)],
    ["Published", fmt(t.published_at)],
    ["Answered", fmt(t.answered_at)],
    ["Closed", fmt(t.closed_at)],
    ["Updated", fmt(t.updated_at)],
    ["Edited (approved)", fmt(t.edited_at)],
    ["Deleted by author", t.owner_deleted_at ? fmt(t.owner_deleted_at) : "—"],
    ["Visitor", t.visitor_id ? `#${t.visitor_id}` : "—"],
  ];
  for (const [k, v] of pairs) meta.append(el("dt", k), el("dd", v));
  $("d-message").textContent = t.message;
  $("clear-ticket-name").hidden = !t.display_name;
  $("d-draft").hidden = !t.edit_submitted_at;
  $("d-draft").dataset.submitted = t.edit_submitted_at || "";
  $("d-draft-meta").replaceChildren();
  $("d-draft-message").textContent = "";
  if (t.edit_submitted_at) {
    $("d-draft-meta").append(el("dt", "Submitted"), el("dd", fmt(t.edit_submitted_at)),
      el("dt", "Title"), el("dd", t.pending_title || ""), el("dt", "Display name"), el("dd", t.pending_display_name || "(anonymous)"));
    $("d-draft-message").textContent = t.pending_message || "";
  }
  $("d-visitor").hidden = !t.visitor_id;
  $("show-visitor").textContent = t.visitor_id ? `Show all posts of visitor #${t.visitor_id}` : "";
  $("show-visitor").dataset.vid = t.visitor_id ? String(t.visitor_id) : "";
  $("answer").value = t.answer || "";
  const link = $("d-link");
  link.replaceChildren();
  if (t.visibility === "published") {
    const a = el("a", `Public page: /feedback/${t.id}`);
    a.href = `${PUBLIC_SITE}/feedback/${t.id}`;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    link.append(a);
  }
  const pending = d.comments.filter((c) => c.visibility === "pending").length;
  $("d-discussion-title").textContent = `Discussion (${d.comments.length}${pending ? `, ${pending} pending` : ""})`;
  $("d-comments").replaceChildren(...d.comments.map(renderComment));
}

async function refresh(okText) {
  await Promise.all([loadList(), loadDetail()]);
  if (okText) show(okText, "ok");
}

async function act(method, path, body, okText) {
  show("");
  try {
    await api(method, path, body);
    await refresh(okText);
  } catch (e) {
    report(e);
    if (e && e.message === "draft_changed") refresh().catch(report); // show the newer draft for review
  }
}

/** Clears the token AND every piece of displayed private data, and invalidates requests still in flight. */
function lock(text) {
  session += 1;
  controller.abort();
  controller = new AbortController();
  clearTimeout(searchTimer);
  token = "";
  storeToken("");
  selectedId = null;
  page = 1;
  $("rows").replaceChildren();
  $("d-meta").replaceChildren();
  $("d-link").replaceChildren();
  $("d-comments").replaceChildren();
  $("d-title").textContent = "";
  $("d-message").textContent = "";
  $("d-discussion-title").textContent = "Discussion";
  $("answer").value = "";
  $("reply").value = "";
  $("counts").textContent = "";
  $("pageinfo").textContent = "";
  $("q").value = "";
  for (const key of FILTERS) $(key).value = "";
  $("pending-replies").checked = false;
  $("token").value = "";
  $("clear-ticket-name").hidden = true;
  $("d-draft").hidden = true;
  $("d-draft-meta").replaceChildren();
  $("d-draft-message").textContent = "";
  $("d-visitor").hidden = true;
  $("show-visitor").textContent = "";
  $("show-visitor").dataset.vid = "";
  visitorFilter = null;
  $("visitor-filter").hidden = true;
  $("edit-pending").checked = false;
  $("detail").hidden = true;
  $("app").hidden = true;
  $("lock").hidden = true;
  $("unlock").hidden = false;
  show(text || "");
}

async function unlock(value) {
  token = value;
  $("unlock").hidden = true;
  $("app").hidden = false;
  $("lock").hidden = false;
  try {
    await loadList();
    storeToken(value);
    show("");
  } catch (e) {
    report(e);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  $("unlock").addEventListener("submit", (e) => { e.preventDefault(); unlock($("token").value.trim()); });
  $("lock").addEventListener("click", () => lock("Locked."));
  $("q").addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { page = 1; loadList().catch(report); }, 300);
  });
  // The draft's submission time travels with the action, so only the reviewed draft can be approved/rejected.
  $("approve-edit").addEventListener("click", () => {
    act("POST", `/admin/api/tickets/${selectedId}/approve-edit`, { submitted_at: $("d-draft").dataset.submitted }, "Edit approved.");
  });
  $("reject-edit").addEventListener("click", () => {
    act("POST", `/admin/api/tickets/${selectedId}/reject-edit`, { submitted_at: $("d-draft").dataset.submitted }, "Edit rejected.");
  });
  $("show-visitor").addEventListener("click", () => {
    const vid = Number($("show-visitor").dataset.vid);
    if (vid > 0) { visitorFilter = vid; page = 1; loadList().catch(report); }
  });
  $("visitor-filter").addEventListener("click", () => { visitorFilter = null; page = 1; loadList().catch(report); });
  $("revoke-visitor").addEventListener("click", () => {
    const vid = Number($("show-visitor").dataset.vid);
    if (!(vid > 0) || !window.confirm(`Sign visitor #${vid} out on every device? Their posts stay.`)) return;
    act("POST", `/admin/api/visitors/${vid}/revoke`, undefined, `Sessions of visitor #${vid} revoked.`);
  });
  for (const key of [...FILTERS, "pending-replies", "edit-pending"]) {
    $(key).addEventListener("change", () => { page = 1; loadList().catch(report); });
  }
  $("prev").addEventListener("click", () => { page -= 1; loadList().catch(report); });
  $("next").addEventListener("click", () => { page += 1; loadList().catch(report); });
  document.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.getAttribute("data-action");
      act("POST", `/admin/api/tickets/${selectedId}/${action}`, undefined, `Done: ${action}.`);
    });
  });
  $("clear-ticket-name").addEventListener("click", () => {
    act("POST", `/admin/api/tickets/${selectedId}/clear-name`, undefined, "Name cleared.");
  });
  $("save-answer").addEventListener("click", () => {
    act("PUT", `/admin/api/tickets/${selectedId}/answer`, { answer: $("answer").value }, "Answer saved.");
  });
  $("remove-answer").addEventListener("click", () => {
    act("DELETE", `/admin/api/tickets/${selectedId}/answer`, undefined, "Answer removed.");
  });
  $("post-reply").addEventListener("click", () => {
    const message = $("reply").value;
    act("POST", `/admin/api/tickets/${selectedId}/comments`, { message }, "Reply posted.").then(() => {
      if ($("message").className === "ok") $("reply").value = "";
    });
  });
  $("delete").addEventListener("click", () => {
    const id = selectedId;
    const typed = window.prompt(`Permanently delete ticket #${id} and all its replies? This cannot be undone.\nType the ticket number to confirm:`);
    if (typed === null) return;
    if (typed.trim() !== String(id)) { show("Not deleted: the number did not match.", "error"); return; }
    selectedId = null; // the detail reload after the delete must not ask for the deleted ticket
    act("DELETE", `/admin/api/tickets/${id}`, { confirmId: id }, `Ticket #${id} deleted.`);
  });

  const saved = readToken();
  if (saved) unlock(saved);
});
