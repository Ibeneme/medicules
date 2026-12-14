"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { ArrowLeft, Building2, Inbox, Loader2, Search, Send, Star } from "lucide-react";
import { getLandlordToken, landlordApi } from "@/lib/landlord/landlord-api";
import { API_CONFIG } from "@/api/config";

/* Landlord → Support Inbox: every clinic's tickets, live. Reply, set status/priority, see ratings. */

type Status = "open" | "in_progress" | "awaiting_customer" | "resolved" | "closed";
type Row = {
  _id: string;
  number: string;
  subject: string;
  category: string;
  priority: "low" | "normal" | "high" | "urgent";
  status: Status;
  unreadForAdmin: number;
  lastMessageAt: string;
  createdAt: string;
  rating?: number;
  company?: { _id: string; name: string };
};
type Full = Row & {
  feedback?: string;
  createdBy?: { firstName?: string; lastName?: string; email?: string; phone?: string };
  company?: { _id: string; name: string; phone?: string; email?: string };
  messages: { _id: string; from: "tenant" | "admin" | "system"; authorName: string; body: string; at: string }[];
};

const BRAND = "#111111";
const ST: Record<Status, [string, string]> = {
  open: ["Open", "bg-blue-500/15 text-blue-600"],
  in_progress: ["In progress", "bg-indigo-500/15 text-indigo-600"],
  awaiting_customer: ["Awaiting clinic", "bg-amber-500/15 text-amber-600"],
  resolved: ["Resolved", "bg-green-500/15 text-green-600"],
  closed: ["Closed", "bg-neutral-500/15 text-neutral-500"],
};
const PR: Record<Row["priority"], string> = { low: "text-neutral-500", normal: "text-neutral-600", high: "text-amber-600", urgent: "text-red-600" };
const msg = (e: any, f: string) => e?.response?.data?.message || f;

export default function SupportInboxPage() {
  const [filter, setFilter] = useState<"active" | "resolved" | "closed" | "">("active");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [stats, setStats] = useState<{ _id: Status; n: number; rating: number | null }[]>([]);
  const [loading, setLoading] = useState(true);
  const [t, setT] = useState<Full | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const openId = useRef<string | null>(null);
  openId.current = t?._id ?? null;
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await landlordApi.get("/support/tickets", { params: { status: filter || undefined, search: q.trim() || undefined } });
      setRows(r.data.data.tickets);
      setStats(r.data.data.stats);
    } catch (e) {
      setErr(msg(e, "Could not load tickets"));
    } finally {
      setLoading(false);
    }
  }, [filter, q]);

  const open = useCallback(async (id: string) => {
    try {
      const r = await landlordApi.get(`/support/tickets/${id}`);
      setT(r.data.data);
      setErr(null);
    } catch (e) {
      setErr(msg(e, "Could not open ticket"));
    }
  }, []);

  useEffect(() => {
    const h = setTimeout(() => void load(), 250);
    return () => clearTimeout(h);
  }, [load]);

  useEffect(() => {
    const s = io(`${API_CONFIG.BASE_URL}/support`, { auth: { token: getLandlordToken() || "" }, transports: ["websocket", "polling"] });
    const on = (p: { ticketId: string }) => {
      void load();
      if (p.ticketId === openId.current) void open(p.ticketId);
    };
    s.on("support:message", on);
    s.on("support:ticket", on);
    return () => {
      s.disconnect();
    };
  }, [load, open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [t?.messages.length]);

  async function send(status?: Status) {
    if (!t || !reply.trim()) return;
    setBusy(true);
    try {
      const r = await landlordApi.post(`/support/tickets/${t._id}/messages`, { body: reply.trim(), status });
      setT({ ...t, ...r.data.data, company: t.company, createdBy: t.createdBy });
      setReply("");
      void load();
    } catch (e) {
      setErr(msg(e, "Could not send"));
    } finally {
      setBusy(false);
    }
  }

  async function update(patch: { status?: Status; priority?: Row["priority"] }) {
    if (!t) return;
    try {
      const r = await landlordApi.patch(`/support/tickets/${t._id}`, patch);
      setT({ ...t, ...r.data.data, company: t.company, createdBy: t.createdBy });
      void load();
    } catch (e) {
      setErr(msg(e, "Could not update"));
    }
  }

  const count = (s: Status) => stats.find((x) => x._id === s)?.n ?? 0;
  const avg = useMemo(() => {
    const rated = stats.filter((x) => x.rating);
    const n = rated.reduce((a, x) => a + x.n, 0);
    return n ? rated.reduce((a, x) => a + (x.rating ?? 0) * x.n, 0) / n : null;
  }, [stats]);

  return (
    <div className="mx-auto max-w-7xl p-3 sm:p-5">
      <div className="mb-4">
        <h1 className="flex items-center gap-2 text-xl font-semibold"><Inbox size={20} color={BRAND} /> Support Inbox</h1>
        <p className="text-sm opacity-60">Messages from clinics. Every conversation is a ticket — reply, resolve, and collect feedback.</p>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["Open", count("open")],
          ["In progress", count("in_progress") + count("awaiting_customer")],
          ["Resolved", count("resolved") + count("closed")],
          ["Avg. rating", avg ? `${avg.toFixed(1)} / 5` : "—"],
        ].map(([l, v]) => (
          <div key={l as string} className="rounded-2xl border border-neutral-500/20 p-3">
            <div className="text-xs opacity-60">{l}</div>
            <div className="text-xl font-bold">{v}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
        {/* list */}
        <section className={`rounded-2xl border border-neutral-500/20 ${t ? "hidden lg:block" : ""}`}>
          <div className="space-y-2 border-b border-neutral-500/20 p-3">
            <label className="relative block">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search subject or ticket number..." className="w-full rounded-full border border-neutral-500/30 bg-transparent py-2 pl-8 pr-3 text-sm outline-none" />
            </label>
            <div className="flex gap-1 overflow-x-auto">
              {([["active", "Active"], ["resolved", "Resolved"], ["closed", "Closed"], ["", "All"]] as const).map(([k, l]) => (
                <button key={k || "all"} onClick={() => setFilter(k)} className="whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold" style={filter === k ? { background: BRAND, color: "#fff" } : { background: "rgba(127,127,127,.1)" }}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          {loading ? (
            <div className="flex justify-center py-10"><Loader2 className="animate-spin opacity-50" /></div>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm opacity-60">No tickets here.</p>
          ) : (
            <ul className="max-h-[65vh] divide-y divide-neutral-500/15 overflow-y-auto">
              {rows.map((r) => (
                <li key={r._id}>
                  <button onClick={() => open(r._id)} className="w-full px-3 py-3 text-left hover:bg-neutral-500/5" style={t?._id === r._id ? { background: "rgba(127,127,127,.12)" } : {}}>
                    <div className="flex items-center gap-2">
                      <span className={`truncate text-sm ${r.unreadForAdmin ? "font-bold" : "font-medium"}`}>{r.subject}</span>
                      {r.unreadForAdmin > 0 && <span className="ml-auto shrink-0 rounded-full px-1.5 text-[10px] font-bold text-white" style={{ background: BRAND }}>{r.unreadForAdmin}</span>}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs opacity-70">
                      <span className="flex items-center gap-1"><Building2 size={11} />{r.company?.name ?? "—"}</span>
                      <span>{r.number}</span>
                      <span className={`font-semibold capitalize ${PR[r.priority]}`}>{r.priority}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${ST[r.status][1]}`}>{ST[r.status][0]}</span>
                      {r.rating && <span className="flex items-center gap-0.5 text-[11px] text-amber-500"><Star size={11} fill="#f59e0b" />{r.rating}</span>}
                      <span className="ml-auto text-[11px] opacity-50">{new Date(r.lastMessageAt).toLocaleString()}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* conversation */}
        <section className={`flex min-h-[60vh] flex-col rounded-2xl border border-neutral-500/20 ${t ? "" : "hidden lg:flex"}`}>
          {!t ? (
            <div className="m-auto text-sm opacity-50">Pick a ticket to read and reply.</div>
          ) : (
            <>
              <div className="flex flex-wrap items-start gap-3 border-b border-neutral-500/20 p-3">
                <button className="lg:hidden" onClick={() => setT(null)} aria-label="Back to list"><ArrowLeft size={18} /></button>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{t.subject}</div>
                  <div className="text-xs opacity-70">
                    {t.number} · {t.company?.name} · {t.createdBy ? `${t.createdBy.firstName ?? ""} ${t.createdBy.lastName ?? ""}`.trim() : ""} {t.createdBy?.email ? `(${t.createdBy.email})` : ""} · {t.category.replace("_", " ")}
                  </div>
                </div>
                <select value={t.priority} onChange={(e) => update({ priority: e.target.value as Row["priority"] })} className="rounded-lg border border-neutral-500/30 bg-transparent px-2 py-1 text-xs" aria-label="Priority">
                  {["low", "normal", "high", "urgent"].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <select value={t.status} onChange={(e) => update({ status: e.target.value as Status })} className="rounded-lg border border-neutral-500/30 bg-transparent px-2 py-1 text-xs" aria-label="Status">
                  {(Object.keys(ST) as Status[]).map((s) => <option key={s} value={s}>{ST[s][0]}</option>)}
                </select>
              </div>

              <div className="max-h-[55vh] flex-1 space-y-2 overflow-y-auto p-3">
                {t.messages.map((m) => (
                  <div key={m._id} className={m.from === "system" ? "text-center" : m.from === "admin" ? "flex justify-end" : "flex justify-start"}>
                    {m.from === "system" ? (
                      <span className="inline-block rounded-full bg-neutral-500/10 px-3 py-1 text-[11px] opacity-70">{m.body}</span>
                    ) : (
                      <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${m.from === "admin" ? "text-white" : "bg-neutral-500/10"}`} style={m.from === "admin" ? { background: BRAND } : {}}>
                        <div className="mb-0.5 text-[11px] font-semibold opacity-75">{m.authorName}</div>
                        <div className="whitespace-pre-wrap break-words">{m.body}</div>
                        <div className="mt-0.5 text-right text-[10px] opacity-60">{new Date(m.at).toLocaleString()}</div>
                      </div>
                    )}
                  </div>
                ))}
                {t.rating && (
                  <div className="rounded-xl bg-amber-500/10 p-3 text-sm">
                    <div className="flex items-center gap-1 font-semibold text-amber-600">
                      {Array.from({ length: 5 }, (_, i) => <Star key={i} size={14} fill={i < t.rating! ? "#f59e0b" : "none"} color="#f59e0b" />)} Clinic feedback
                    </div>
                    {t.feedback && <p className="mt-1 opacity-80">{t.feedback}</p>}
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {t.status !== "closed" && (
                <div className="border-t border-neutral-500/20 p-3">
                  <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} placeholder="Write a reply to the clinic..." className="w-full rounded-xl border border-neutral-500/30 bg-transparent px-3 py-2 text-sm outline-none" />
                  <div className="mt-2 flex flex-wrap justify-end gap-2">
                    <button disabled={busy || !reply.trim()} onClick={() => send("awaiting_customer")} className="rounded-full border border-neutral-500/30 px-3 py-1.5 text-xs font-semibold disabled:opacity-50">Reply &amp; wait for clinic</button>
                    <button disabled={busy || !reply.trim()} onClick={() => send("resolved")} className="rounded-full border border-green-600/40 px-3 py-1.5 text-xs font-semibold text-green-600 disabled:opacity-50">Reply &amp; resolve</button>
                    <button disabled={busy || !reply.trim()} onClick={() => send()} className="flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50" style={{ background: BRAND }}>
                      {busy ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />} Send
                    </button>
                  </div>
                </div>
              )}
              {err && <p className="px-3 pb-2 text-sm text-red-500">{err}</p>}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
