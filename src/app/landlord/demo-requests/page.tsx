"use client";

import { useCallback, useEffect, useState } from "react";
import { Mail, Phone, Send } from "lucide-react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useLandlordUI, Card, PageHeader, Input, PrimaryButton, GhostButton, Pill, Modal } from "@/components/landlord/LandlordUI";

const STATUSES = ["new", "contacted", "scheduled", "closed"] as const;
type Status = (typeof STATUSES)[number];
const TONE: Record<Status, string> = { new: "warning", contacted: "info", scheduled: "active", closed: "none" };

type Reply = { _id: string; subject: string; body: string; sentBy: string; sentAt: string };
type DemoRequest = {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  facility: string;
  facilityType?: string;
  facilitySize?: string;
  solutions: string[];
  message?: string;
  lang?: string;
  status: Status;
  notes?: string;
  replies: Reply[];
  createdAt: string;
};

const fmt = (d: string) => new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export default function DemoRequestsPage() {
  const ui = useLandlordUI();
  const [items, setItems] = useState<DemoRequest[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<Status | "">("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<DemoRequest | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    landlordApi
      .get("/demo-requests", { params: { status: filter || undefined, search: search || undefined } })
      .then((res) => {
        setItems(res.data.data.items);
        setCounts(res.data.data.counts);
      })
      .finally(() => setLoading(false));
  }, [filter, search]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  function openRequest(r: DemoRequest) {
    setOpen(r);
    setErr("");
    setSubject(r.lang === "fr" ? "Votre démo Medicules" : "Your Medicules demo");
    setBody(
      r.lang === "fr"
        ? `Bonjour ${r.name},\n\nMerci pour votre intérêt pour Medicules. Quand seriez-vous disponible pour une démo de 30 minutes ?\n\nCordialement,\nL'équipe Medicules`
        : `Hi ${r.name},\n\nThanks for your interest in Medicules. When would be a good time for a 30-minute demo?\n\nBest regards,\nThe Medicules team`,
    );
  }

  async function setStatus(r: DemoRequest, status: Status) {
    const res = await landlordApi.patch(`/demo-requests/${r._id}`, { status });
    setOpen((o) => (o && o._id === r._id ? { ...o, status: res.data.data.status } : o));
    load();
  }

  async function sendReply() {
    if (!open || !subject.trim() || !body.trim()) return;
    setSending(true);
    setErr("");
    try {
      const res = await landlordApi.post(`/demo-requests/${open._id}/reply`, { subject, body });
      setOpen(res.data.data);
      setBody("");
      load();
    } catch (e) {
      setErr((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "The email could not be sent.");
    } finally {
      setSending(false);
    }
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="max-w-5xl">
      <PageHeader ui={ui} title="Demo Requests" description="Submissions from the Book a demo form on medicules.com." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(["", ...STATUSES] as const).map((s) => (
          <button
            key={s || "all"}
            onClick={() => setFilter(s)}
            className="rounded-full border px-3 py-1.5 text-xs font-semibold capitalize"
            style={{
              borderColor: filter === s ? ui.primary : ui.border,
              color: filter === s ? ui.primary : ui.text,
              backgroundColor: ui.inner,
            }}
          >
            {s || "All"} ({s ? counts[s] ?? 0 : total})
          </button>
        ))}
        <div className="ml-auto w-64">
          <Input ui={ui} placeholder="Search name, email, hospital" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {items.map((r) => (
          <button key={r._id} onClick={() => openRequest(r)} className="text-left">
            <Card ui={ui} className="!p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="font-medium truncate">
                  {r.facility} <span style={{ color: ui.muted }}>· {r.name}</span>
                </div>
                <div className="text-xs truncate" style={{ color: ui.muted }}>
                  {r.email}
                  {r.phone ? ` · ${r.phone}` : ""} · {fmt(r.createdAt)}
                </div>
              </div>
              <Pill ui={ui} tone={TONE[r.status]}>
                {r.status}
              </Pill>
            </Card>
          </button>
        ))}
        {!loading && items.length === 0 && (
          <div className="text-sm" style={{ color: ui.muted }}>
            No demo requests yet.
          </div>
        )}
      </div>

      <Modal ui={ui} open={!!open} title={open ? `${open.facility}` : ""} onClose={() => setOpen(null)} maxWidth="max-w-2xl">
        {open && (
          <div className="flex max-h-[75vh] flex-col gap-4 overflow-y-auto text-sm">
            <div className="grid grid-cols-[120px_1fr] gap-y-1.5">
              <span style={{ color: ui.muted }}>Name</span>
              <span>{open.name}</span>
              <span style={{ color: ui.muted }}>Email</span>
              <a href={`mailto:${open.email}`} className="flex items-center gap-1 underline" style={{ color: ui.primary }}>
                <Mail size={12} /> {open.email}
              </a>
              {open.phone && (
                <>
                  <span style={{ color: ui.muted }}>Phone</span>
                  <a href={`tel:${open.phone}`} className="flex items-center gap-1 underline" style={{ color: ui.primary }}>
                    <Phone size={12} /> {open.phone}
                  </a>
                </>
              )}
              {open.facilityType && (
                <>
                  <span style={{ color: ui.muted }}>Type</span>
                  <span>{open.facilityType}</span>
                </>
              )}
              {open.facilitySize && (
                <>
                  <span style={{ color: ui.muted }}>Size</span>
                  <span>{open.facilitySize}</span>
                </>
              )}
              {open.solutions?.length > 0 && (
                <>
                  <span style={{ color: ui.muted }}>Interested in</span>
                  <span>{open.solutions.join(", ")}</span>
                </>
              )}
              <span style={{ color: ui.muted }}>Received</span>
              <span>
                {fmt(open.createdAt)}
                {open.lang ? ` · ${open.lang.toUpperCase()}` : ""}
              </span>
            </div>
            {open.message && (
              <div className="whitespace-pre-wrap rounded-xl p-3" style={{ backgroundColor: ui.inner }}>
                {open.message}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs" style={{ color: ui.muted }}>
                Status:
              </span>
              {STATUSES.map((s) => (
                <button
                  key={s}
                  onClick={() => setStatus(open, s)}
                  className="rounded-full border px-3 py-1 text-xs font-semibold capitalize"
                  style={{ borderColor: open.status === s ? ui.primary : ui.border, color: open.status === s ? ui.primary : ui.text }}
                >
                  {s}
                </button>
              ))}
            </div>

            {open.replies?.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="text-xs font-semibold" style={{ color: ui.muted }}>
                  Emails sent
                </div>
                {open.replies.map((m) => (
                  <div key={m._id} className="rounded-xl border p-3" style={{ borderColor: ui.border }}>
                    <div className="mb-1 text-xs" style={{ color: ui.muted }}>
                      {fmt(m.sentAt)} · {m.sentBy} · <b>{m.subject}</b>
                    </div>
                    <div className="whitespace-pre-wrap">{m.body}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2 border-t pt-4" style={{ borderColor: ui.border }}>
              <div className="text-xs font-semibold" style={{ color: ui.muted }}>
                Email {open.name} (sent from contact@medicules.com)
              </div>
              <Input ui={ui} placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={7}
                className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                style={{ backgroundColor: ui.inner, borderColor: ui.border, color: ui.text }}
              />
              {err && <div className="text-xs text-red-500">{err}</div>}
              <div className="flex gap-2">
                <PrimaryButton ui={ui} onClick={sendReply} disabled={sending || !subject.trim() || !body.trim()}>
                  <span className="flex items-center gap-2">
                    <Send size={14} /> {sending ? "Sending…" : "Send email"}
                  </span>
                </PrimaryButton>
                <GhostButton ui={ui} onClick={() => setOpen(null)}>
                  Close
                </GhostButton>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
