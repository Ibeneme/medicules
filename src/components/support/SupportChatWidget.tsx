"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { ArrowLeft, Headset, Loader2, MessageSquarePlus, Send, Star, X } from "lucide-react";
import api, { getAccessToken, getErrorMessage } from "@/api/services";
import { API_CONFIG } from "@/api/config";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useTheme } from "@/contexts/theme-context";

/* Floating "Help" chat: clinic staff message the Medicules team. Each conversation is a ticket. */

type Msg = { _id: string; from: "tenant" | "admin" | "system"; authorName: string; body: string; at: string };
type Ticket = {
  _id: string;
  number: string;
  subject: string;
  category: string;
  status: "open" | "in_progress" | "awaiting_customer" | "resolved" | "closed";
  unreadForTenant: number;
  lastMessageAt: string;
  rating?: number;
  messages?: Msg[];
};

const STATUS: Record<Ticket["status"], [string, string]> = {
  open: ["Open", "bg-blue-500/15 text-blue-600"],
  in_progress: ["In progress", "bg-indigo-500/15 text-indigo-600"],
  awaiting_customer: ["Waiting on you", "bg-amber-500/15 text-amber-600"],
  resolved: ["Resolved", "bg-green-500/15 text-green-600"],
  closed: ["Closed", "bg-neutral-500/15 text-neutral-500"],
};
const CATS = [
  ["general", "General question"],
  ["bug", "Something is broken"],
  ["billing", "Billing & subscription"],
  ["account", "Account & access"],
  ["training", "How do I…"],
  ["feature_request", "Feature request"],
];

export function SupportChatWidget() {
  const { facilityId } = useFacilityId();
  const { colors, primaryColor } = useTheme();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"list" | "new" | "chat">("list");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [active, setActive] = useState<Ticket | null>(null);
  const [draft, setDraft] = useState("");
  const [nt, setNt] = useState({ subject: "", category: "general", message: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState("");

  // Help button can be dragged anywhere; it stays where it was dropped (kept per browser).
  const [pos, setPos] = useState<{ right: number; bottom: number } | null>(null);
  const dragged = useRef(false);
  useEffect(() => {
    try { const v = JSON.parse(localStorage.getItem("help-btn-pos") || "null"); if (v && typeof v.right === "number") setPos(v); } catch {}
  }, []);
  function startDrag(e: React.PointerEvent<HTMLButtonElement>) {
    const el = e.currentTarget, r = el.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY, startRight = innerWidth - r.right, startBottom = innerHeight - r.bottom;
    dragged.current = false;
    let last: { right: number; bottom: number } | null = null;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!dragged.current && Math.hypot(dx, dy) < 6) return;
      dragged.current = true;
      last = {
        right: Math.min(Math.max(startRight - dx, 8), innerWidth - r.width - 8),
        bottom: Math.min(Math.max(startBottom - dy, 8), innerHeight - r.height - 8),
      };
      setPos(last);
    };
    const up = () => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", up);
      if (last) localStorage.setItem("help-btn-pos", JSON.stringify(last));
    };
    addEventListener("pointermove", move); addEventListener("pointerup", up);
  }
  const endRef = useRef<HTMLDivElement>(null);
  const activeId = useRef<string | null>(null);
  activeId.current = active?._id ?? null;

  const base = facilityId ? `/companies/${facilityId}/support/tickets` : null;
  const unread = tickets.reduce((t, x) => t + (x.unreadForTenant || 0), 0);

  const loadList = useCallback(async () => {
    if (!base) return;
    try {
      const r = await api.get(base);
      setTickets(r.data.data);
    } catch {}
  }, [base]);

  const openTicket = useCallback(
    async (id: string) => {
      if (!base) return;
      try {
        const r = await api.get(`${base}/${id}`);
        setActive(r.data.data);
        setView("chat");
        void loadList();
      } catch (e) {
        setErr(getErrorMessage(e, "Could not open the ticket"));
      }
    },
    [base, loadList],
  );

  useEffect(() => {
    void loadList();
  }, [loadList]);

  // live replies from the support team
  useEffect(() => {
    if (!facilityId) return;
    const s = io(`${API_CONFIG.BASE_URL}/support`, { auth: { token: getAccessToken() || "" }, transports: ["websocket", "polling"] });
    const onChange = (p: { ticketId: string }) => {
      if (p.ticketId === activeId.current) void openTicket(p.ticketId);
      else void loadList();
    };
    s.on("support:message", onChange);
    s.on("support:ticket", onChange);
    return () => {
      s.disconnect();
    };
  }, [facilityId, loadList, openTicket]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active?.messages?.length, view]);

  async function create() {
    if (!base) return;
    if (nt.subject.trim().length < 3) return setErr("Add a short subject");
    if (!nt.message.trim()) return setErr("Describe the problem");
    setBusy(true);
    setErr(null);
    try {
      const r = await api.post(base, nt);
      setActive(r.data.data);
      setNt({ subject: "", category: "general", message: "" });
      setView("chat");
      void loadList();
    } catch (e) {
      setErr(getErrorMessage(e, "Could not send"));
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    if (!base || !active || !draft.trim()) return;
    setBusy(true);
    try {
      const r = await api.post(`${base}/${active._id}/messages`, { body: draft.trim() });
      setActive(r.data.data);
      setDraft("");
    } catch (e) {
      setErr(getErrorMessage(e, "Could not send"));
    } finally {
      setBusy(false);
    }
  }

  async function rate() {
    if (!base || !active || !rating) return;
    setBusy(true);
    try {
      const r = await api.post(`${base}/${active._id}/feedback`, { rating, feedback: feedback.trim() || undefined });
      setActive(r.data.data);
      setRating(0);
      setFeedback("");
      void loadList();
    } catch (e) {
      setErr(getErrorMessage(e, "Could not save your rating"));
    } finally {
      setBusy(false);
    }
  }

  if (!facilityId) return null;
  const panel = { background: colors.bg, borderColor: colors.border, color: colors.text };
  const input = "w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none";

  return (
    <>
      {!open && (
        <button
          onPointerDown={startDrag}
          onClick={() => { if (!dragged.current) setOpen(true); }}
          className="fixed z-[60] flex touch-none select-none items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-white shadow-lg"
          style={{
            background: primaryColor,
            right: pos ? pos.right : 24,
            bottom: pos ? pos.bottom : "var(--help-bottom)",
            cursor: "grab",
          }}
          aria-label="Open help chat (drag to move)"
          title="Drag to move"
        >
          <Headset size={18} /> <span className="hidden sm:inline">Help</span>
          {unread > 0 && <span className="rounded-full bg-white px-1.5 text-xs" style={{ color: primaryColor }}>{unread}</span>}
        </button>
      )}
      {/* default spot: bottom right, 40px up on larger screens, 20px on phones */}
      <style>{`:root{--help-bottom:20px}@media (min-width:640px){:root{--help-bottom:40px}}`}</style>

      {open && (
        <div className="fixed inset-0 z-[70] flex flex-col border shadow-2xl sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[600px] sm:max-h-[85vh] sm:w-[380px] sm:rounded-2xl" style={{ ...panel, zIndex: 2147483647 /* above the floating cart dock */ }}>
          {/* header */}
          <div className="flex items-center gap-2 rounded-t-2xl px-4 py-3 text-white" style={{ background: primaryColor }}>
            {view !== "list" && (
              <button onClick={() => { setView("list"); setActive(null); setErr(null); }} aria-label="Back"><ArrowLeft size={18} /></button>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{view === "chat" && active ? active.subject : view === "new" ? "New conversation" : "Medicules Support"}</div>
              <div className="truncate text-xs opacity-80">{view === "chat" && active ? `${active.number} · ${STATUS[active.status][0]}` : "We usually reply within a few hours"}</div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close help chat"><X size={18} /></button>
          </div>

          {/* list */}
          {view === "list" && (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="p-3">
                <button onClick={() => { setView("new"); setErr(null); }} className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white" style={{ background: primaryColor }}>
                  <MessageSquarePlus size={16} /> Start a new conversation
                </button>
              </div>
              <ul className="flex-1 divide-y overflow-y-auto" style={{ borderColor: colors.border }}>
                {tickets.length === 0 && <li className="p-6 text-center text-sm opacity-60">No conversations yet. Stuck on something? Tell us.</li>}
                {tickets.map((t) => (
                  <li key={t._id}>
                    <button onClick={() => openTicket(t._id)} className="flex w-full items-start gap-2 px-4 py-3 text-left hover:bg-neutral-500/5" style={{ borderColor: colors.border }}>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{t.subject}</div>
                        <div className="text-xs opacity-60">{t.number} · {new Date(t.lastMessageAt).toLocaleString()}</div>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS[t.status][1]}`}>{STATUS[t.status][0]}</span>
                      {t.unreadForTenant > 0 && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: primaryColor }} />}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* new ticket */}
          {view === "new" && (
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              <select value={nt.category} onChange={(e) => setNt({ ...nt, category: e.target.value })} className={input} style={{ borderColor: colors.border }} aria-label="Topic">
                {CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <input value={nt.subject} onChange={(e) => setNt({ ...nt, subject: e.target.value })} placeholder="Subject, e.g., Can't print lab results" className={input} style={{ borderColor: colors.border }} />
              <textarea value={nt.message} onChange={(e) => setNt({ ...nt, message: e.target.value })} rows={6} placeholder="What happened? Include the page and what you expected. Please don't paste patient details." className={input} style={{ borderColor: colors.border }} />
              {err && <p className="text-sm text-red-500">{err}</p>}
              <button onClick={create} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white disabled:opacity-60" style={{ background: primaryColor }}>
                {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Send
              </button>
            </div>
          )}

          {/* conversation */}
          {view === "chat" && active && (
            <>
              <div className="flex-1 space-y-2 overflow-y-auto p-3">
                {(active.messages ?? []).map((m) => (
                  <div key={m._id} className={m.from === "system" ? "text-center" : m.from === "tenant" ? "flex justify-end" : "flex justify-start"}>
                    {m.from === "system" ? (
                      <span className="inline-block rounded-full bg-neutral-500/10 px-3 py-1 text-[11px] opacity-70">{m.body}</span>
                    ) : (
                      <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${m.from === "tenant" ? "text-white" : "bg-neutral-500/10"}`} style={m.from === "tenant" ? { background: primaryColor } : {}}>
                        {m.from === "admin" && <div className="mb-0.5 text-[11px] font-semibold opacity-70">{m.authorName} · Medicules</div>}
                        <div className="whitespace-pre-wrap break-words">{m.body}</div>
                        <div className="mt-0.5 text-right text-[10px] opacity-60">{new Date(m.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
                      </div>
                    )}
                  </div>
                ))}
                <div ref={endRef} />
              </div>

              {active.status === "resolved" && (
                <div className="border-t p-3" style={{ borderColor: colors.border }}>
                  <div className="mb-1 text-sm font-medium">How did we do?</div>
                  <div className="mb-2 flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} onClick={() => setRating(n)} aria-label={`${n} stars`}>
                        <Star size={22} fill={n <= rating ? "#f59e0b" : "none"} color="#f59e0b" />
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Any comments? (optional)" className={input} style={{ borderColor: colors.border }} />
                    <button onClick={rate} disabled={!rating || busy} className="rounded-xl px-3 text-sm font-semibold text-white disabled:opacity-50" style={{ background: primaryColor }}>Rate</button>
                  </div>
                </div>
              )}

              {active.status !== "closed" ? (
                <div className="flex gap-2 border-t p-3" style={{ borderColor: colors.border }}>
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
                    rows={1}
                    placeholder={active.status === "resolved" ? "Still need help? Reply to reopen..." : "Type a message..."}
                    className={`${input} resize-none`}
                    style={{ borderColor: colors.border }}
                  />
                  <button onClick={send} disabled={busy || !draft.trim()} className="grid w-10 shrink-0 place-items-center rounded-xl text-white disabled:opacity-50" style={{ background: primaryColor }} aria-label="Send message">
                    <Send size={16} />
                  </button>
                </div>
              ) : (
                <div className="border-t p-3 text-center text-xs opacity-60" style={{ borderColor: colors.border }}>
                  Closed{active.rating ? ` · you rated ${active.rating}/5` : ""}. Need more help? Start a new conversation.
                </div>
              )}
              {err && <p className="px-3 pb-2 text-sm text-red-500">{err}</p>}
            </>
          )}
        </div>
      )}
    </>
  );
}
