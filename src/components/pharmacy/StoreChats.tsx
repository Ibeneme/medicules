"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Phone, Send } from "lucide-react";
import api, { getErrorMessage } from "@/api/services";
import { useTheme } from "@/contexts/theme-context";
import { useToast } from "@/contexts/toast-context";

/* Pharmacy side of the shop chat: list of customer conversations + reply box. */

type Chat = {
  _id: string;
  customer: { name: string; phone?: string };
  messages: { from: "customer" | "store"; body: string; at: string; authorName?: string }[];
  status: "open" | "closed";
  unreadForStore: number;
  lastMessageAt: string;
};

export function StoreChats({ facilityId, tick }: { facilityId: string; tick: number }) {
  const { colors, primaryColor } = useTheme();
  const { showToast } = useToast();
  const [list, setList] = useState<Chat[]>([]);
  const [open, setOpen] = useState<Chat | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const base = `/companies/${facilityId}/pharmacy-store/chats`;

  const load = useCallback(() => {
    api.get(base).then((r) => setList(r.data)).catch(() => {});
  }, [base]);
  const show = useCallback((id: string) => api.get(`${base}/${id}`).then((r) => setOpen(r.data)).then(load).catch(() => {}), [base, load]);

  useEffect(load, [load, tick]);
  useEffect(() => {
    if (open && tick) void show(open._id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth" }), [open?.messages.length]);

  async function send() {
    if (!open || !draft.trim()) return;
    setBusy(true);
    try {
      const r = await api.post(`${base}/${open._id}/messages`, { body: draft.trim() });
      setOpen(r.data);
      setDraft("");
      load();
    } catch (e) {
      showToast(getErrorMessage(e, "Could not send"), "error");
    } finally {
      setBusy(false);
    }
  }
  async function toggle() {
    if (!open) return;
    const r = await api.patch(`${base}/${open._id}`, { status: open.status === "open" ? "closed" : "open" });
    setOpen(r.data);
    load();
  }

  return (
    <div className="grid min-h-[60vh] gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <ul className={`divide-y overflow-hidden rounded-2xl border ${open ? "hidden lg:block" : ""}`} style={{ borderColor: colors.border }}>
        {list.length === 0 && <li className="p-8 text-center text-sm opacity-60">No messages yet. Customers can chat with you from your shop page.</li>}
        {list.map((c) => (
          <li key={c._id} style={{ borderColor: colors.border }}>
            <button onClick={() => show(c._id)} className="w-full px-4 py-3 text-left hover:bg-neutral-500/5" style={open?._id === c._id ? { background: "rgba(127,127,127,.08)" } : {}}>
              <div className="flex items-center gap-2">
                <span className={`truncate text-sm ${c.unreadForStore ? "font-bold" : "font-medium"}`}>{c.customer.name}</span>
                {c.status === "closed" && <span className="text-[10px] opacity-50">closed</span>}
                {c.unreadForStore > 0 && <span className="ml-auto rounded-full px-1.5 text-[10px] font-bold text-white" style={{ background: primaryColor }}>{c.unreadForStore}</span>}
              </div>
              <div className="truncate text-xs opacity-60">{c.messages[c.messages.length - 1]?.body}</div>
            </button>
          </li>
        ))}
      </ul>
      <section className={`flex flex-col rounded-2xl border ${open ? "" : "hidden lg:flex"}`} style={{ borderColor: colors.border }}>
        {!open ? (
          <div className="m-auto text-sm opacity-50">Pick a conversation.</div>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b px-4 py-3" style={{ borderColor: colors.border }}>
              <button className="lg:hidden" onClick={() => setOpen(null)} aria-label="Back"><ArrowLeft size={18} /></button>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{open.customer.name}</div>
                {open.customer.phone && <a href={`tel:${open.customer.phone}`} className="flex items-center gap-1 text-xs" style={{ color: primaryColor }}><Phone size={11} /> {open.customer.phone}</a>}
              </div>
              <button onClick={toggle} className="rounded-full border px-3 py-1 text-xs font-semibold" style={{ borderColor: colors.border }}>{open.status === "open" ? "Close chat" : "Reopen"}</button>
            </div>
            <div className="max-h-[55vh] flex-1 space-y-2 overflow-y-auto p-4">
              {open.messages.map((m, i) => (
                <div key={i} className={m.from === "store" ? "flex justify-end" : "flex"}>
                  <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${m.from === "store" ? "text-white" : "bg-neutral-500/10"}`} style={m.from === "store" ? { background: primaryColor } : {}}>
                    <div className="whitespace-pre-wrap break-words">{m.body}</div>
                    <div className="mt-0.5 text-right text-[10px] opacity-60">{m.authorName ? `${m.authorName} · ` : ""}{new Date(m.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
                  </div>
                </div>
              ))}
              <div ref={end} />
            </div>
            <div className="flex gap-2 border-t p-3" style={{ borderColor: colors.border }}>
              <textarea
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
                placeholder="Reply to the customer... e.g., Yes, we have it in stock"
                className="w-full resize-none rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
                style={{ borderColor: colors.border }}
              />
              <button disabled={busy || !draft.trim()} onClick={send} className="grid w-10 shrink-0 place-items-center rounded-xl text-white disabled:opacity-50" style={{ background: primaryColor }} aria-label="Send reply"><Send size={16} /></button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
