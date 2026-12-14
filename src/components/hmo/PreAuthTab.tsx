"use client";

import { useCallback, useEffect, useState } from "react";
import { DatePicker } from "@/components/ui/pickers";
import { Plus, Trash2 } from "lucide-react";
import api, { getErrorMessage } from "@/api/services";
import { useToast } from "@/contexts/toast-context";
import { useTheme } from "@/contexts/theme-context";
import { ActionButton } from "@/components/ui/items";
import { Badge, Field, fmtDate, naira, pname, Sheet, useInputClass } from "./kit";

const TONE: Record<string, "amber" | "green" | "red" | "grey" | "indigo"> = { requested: "amber", approved: "green", declined: "red", used: "indigo", expired: "grey" };

export function PreAuthTab({ facilityId, newFor, clearNew }: { facilityId: string; newFor: any | null; clearNew: () => void }) {
  const { showToast } = useToast();
  const { colors } = useTheme();
  const inp = useInputClass();
  const [rows, setRows] = useState<any[]>([]);
  const [filter, setFilter] = useState("requested");
  const [req, setReq] = useState<{ cover: any; diagnosis: string; notes: string; services: { description: string; amount: string }[] } | null>(null);
  const [resp, setResp] = useState<{ pa: any; status: "approved" | "declined"; paCode: string; amountApproved: string; validTo: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.get(`/companies/${facilityId}/hmo/preauth`, { params: { status: filter || undefined } }).then((r) => setRows(r.data.data)).catch(() => {});
  }, [facilityId, filter]);
  useEffect(load, [load]);
  useEffect(() => {
    if (newFor) {
      setReq({ cover: newFor, diagnosis: "", notes: "", services: [{ description: "", amount: "" }] });
      clearNew();
    }
  }, [newFor, clearNew]);

  async function submitReq() {
    if (!req) return;
    const services = req.services.filter((s) => s.description.trim()).map((s) => ({ description: s.description.trim(), amount: Number(s.amount) || 0 }));
    if (!services.length) return showToast("Add at least one service", "error");
    setBusy(true);
    try {
      await api.post(`/companies/${facilityId}/hmo/preauth`, { coverId: req.cover._id, services, diagnosis: req.diagnosis || undefined, notes: req.notes || undefined });
      showToast("PA request logged — call or use the HMO portal, then record their answer here", "success");
      setReq(null);
      setFilter("requested");
      load();
    } catch (e) {
      showToast(getErrorMessage(e, "Could not save"), "error");
    } finally {
      setBusy(false);
    }
  }
  async function submitResp() {
    if (!resp) return;
    setBusy(true);
    try {
      await api.post(`/companies/${facilityId}/hmo/preauth/${resp.pa._id}/respond`, {
        status: resp.status,
        paCode: resp.paCode || undefined,
        amountApproved: resp.amountApproved ? Number(resp.amountApproved) : undefined,
        validTo: resp.validTo || undefined,
      });
      showToast(resp.status === "approved" ? `PA code ${resp.paCode.toUpperCase()} saved` : "Marked declined", "success");
      setResp(null);
      load();
    } catch (e) {
      showToast(getErrorMessage(e, "Could not save"), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 overflow-x-auto">
          {[["requested", "Waiting"], ["approved", "Approved"], ["declined", "Declined"], ["used", "Used"], ["", "All"]].map(([k, l]) => (
            <button key={k || "all"} onClick={() => setFilter(k)} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${filter === k ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900" : "bg-neutral-500/10"}`}>{l}</button>
          ))}
        </div>
        <p className="text-xs opacity-60">Start a request from the Enrollees tab (Request PA).</p>
      </div>
      <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: colors.border }}>
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wide opacity-60">
            <tr>{["Patient", "HMO", "Services", "Requested", "Status / code", ""].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center opacity-60">Nothing here.</td></tr>}
            {rows.map((p) => (
              <tr key={p._id} className="border-t align-top" style={{ borderColor: colors.border }}>
                <td className="px-4 py-3"><div className="font-medium">{pname(p.patient)}</div><div className="text-xs opacity-60">{p.cover?.enrolleeId}</div></td>
                <td className="px-4 py-3">{p.payer?.name}</td>
                <td className="px-4 py-3 text-xs">{p.services.map((s: any) => s.description).join(", ")}{p.diagnosis && <div className="opacity-60">Dx: {p.diagnosis}</div>}</td>
                <td className="px-4 py-3"><div>{naira(p.amountRequested)}</div><div className="text-xs opacity-60">{fmtDate(p.createdAt)}</div></td>
                <td className="px-4 py-3"><Badge tone={TONE[p.status]}>{p.status}</Badge>{p.paCode && <div className="mt-1 font-mono text-xs">{p.paCode}</div>}{p.amountApproved ? <div className="text-xs opacity-60">{naira(p.amountApproved)} approved</div> : null}</td>
                <td className="px-4 py-3 text-right">
                  {p.status === "requested" && <ActionButton size="sm" onClick={() => setResp({ pa: p, status: "approved", paCode: "", amountApproved: String(p.amountRequested), validTo: "" })}>Record answer</ActionButton>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Sheet open={!!req} title={`Request PA — ${pname(req?.cover?.patient)}`} onClose={() => setReq(null)}>
        {req && (
          <div className="space-y-3">
            <p className="text-xs opacity-60">{req.cover.payer?.name} · {req.cover.enrolleeId}</p>
            <Field label="Diagnosis"><input {...inp} value={req.diagnosis} onChange={(e) => setReq({ ...req, diagnosis: e.target.value })} placeholder="e.g., Malaria (B54)" /></Field>
            <div className="space-y-2">
              <span className="text-xs font-medium opacity-70">Services needing approval</span>
              {req.services.map((s, i) => (
                <div key={i} className="flex gap-2">
                  <input {...inp} value={s.description} onChange={(e) => setReq({ ...req, services: req.services.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)) })} placeholder="e.g., Abdominal ultrasound" />
                  <input {...inp} className={`${inp.className} w-28`} inputMode="numeric" value={s.amount} onChange={(e) => setReq({ ...req, services: req.services.map((x, j) => (j === i ? { ...x, amount: e.target.value.replace(/\D/g, "") } : x)) })} placeholder="₦ e.g., 15000" />
                  {req.services.length > 1 && <button aria-label="Remove service" onClick={() => setReq({ ...req, services: req.services.filter((_, j) => j !== i) })}><Trash2 size={15} /></button>}
                </div>
              ))}
              <button className="flex items-center gap-1 text-xs font-semibold" onClick={() => setReq({ ...req, services: [...req.services, { description: "", amount: "" }] })}><Plus size={13} /> Add service</button>
            </div>
            <Field label="Notes"><textarea {...inp} rows={2} value={req.notes} onChange={(e) => setReq({ ...req, notes: e.target.value })} placeholder="e.g., Called HMO call centre 10:15, ticket #4421" /></Field>
            <ActionButton className="w-full" loading={busy} onClick={submitReq}>Log request</ActionButton>
          </div>
        )}
      </Sheet>

      <Sheet open={!!resp} title="Record the HMO's answer" onClose={() => setResp(null)}>
        {resp && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {(["approved", "declined"] as const).map((s) => (
                <button key={s} onClick={() => setResp({ ...resp, status: s })} className={`rounded-xl border py-2.5 text-sm font-semibold ${resp.status === s ? (s === "approved" ? "border-green-600 text-green-600" : "border-red-600 text-red-600") : ""}`} style={resp.status === s ? {} : { borderColor: colors.border }}>
                  {s === "approved" ? "Approved" : "Declined"}
                </button>
              ))}
            </div>
            {resp.status === "approved" && (
              <>
                <Field label="PA code"><input {...inp} value={resp.paCode} onChange={(e) => setResp({ ...resp, paCode: e.target.value.toUpperCase() })} placeholder="e.g., PA-HYG-778812" /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Amount approved (₦)"><input {...inp} inputMode="numeric" value={resp.amountApproved} onChange={(e) => setResp({ ...resp, amountApproved: e.target.value.replace(/\D/g, "") })} placeholder="e.g., 15000" /></Field>
                  <DatePicker label="Code valid until" value={resp.validTo} onChange={(v) => setResp({ ...resp, validTo: v })} placeholder="Expiry date" min={new Date().toISOString().slice(0, 10)} />
                </div>
              </>
            )}
            <ActionButton className="w-full" loading={busy} onClick={submitResp}>Save</ActionButton>
          </div>
        )}
      </Sheet>
    </div>
  );
}
