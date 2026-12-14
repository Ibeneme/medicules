"use client";

import { useCallback, useEffect, useState } from "react";
import { MonthPicker, Select } from "@/components/ui/pickers";
import { Download, FilePlus2, Send } from "lucide-react";
import api, { getErrorMessage } from "@/api/services";
import { API_CONFIG } from "@/api/config";
import { useToast } from "@/contexts/toast-context";
import { useTheme } from "@/contexts/theme-context";
import { ActionButton } from "@/components/ui/items";
import { Badge, Field, fmtDate, naira, pname, Sheet, useInputClass, type Payer } from "./kit";

const TONE: Record<string, "grey" | "blue" | "amber" | "green" | "indigo" | "red"> = {
  draft: "grey",
  submitted: "blue",
  queried: "amber",
  approved: "indigo",
  partially_paid: "amber",
  paid: "green",
  rejected: "red",
};
const thisMonth = () => new Date().toISOString().slice(0, 7);

export function ClaimsTab({ facilityId, payers, onChange }: { facilityId: string; payers: Payer[]; onChange: () => void }) {
  const { showToast } = useToast();
  const { colors } = useTheme();
  const inp = useInputClass();
  const [view, setView] = useState<"ready" | "draft" | "open" | "paid" | "rejected">("ready");
  const [ready, setReady] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [open, setOpen] = useState<any | null>(null);
  const [make, setMake] = useState<{ visit: any; diagnosis: string } | null>(null);
  const [act, setAct] = useState<{ kind: "approve" | "query" | "pay" | "reject"; amount: string; note: string } | null>(null);
  const [batch, setBatch] = useState({ payerId: "", month: thisMonth() });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (view === "ready") api.get(`/companies/${facilityId}/hmo/claims/ready`).then((r) => setReady(r.data.data)).catch(() => {});
    else api.get(`/companies/${facilityId}/hmo/claims`, { params: { status: view } }).then((r) => setClaims(r.data.data)).catch(() => {});
  }, [facilityId, view]);
  useEffect(load, [load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      showToast(ok, "success");
      load();
      onChange();
      return true;
    } catch (e) {
      showToast(getErrorMessage(e, "Something went wrong"), "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  async function createClaim() {
    if (!make) return;
    const ok = await run(() => api.post(`/companies/${facilityId}/hmo/claims`, { visitId: make.visit._id, diagnosis: make.diagnosis || undefined }), "Claim created as a draft");
    if (ok) setMake(null);
  }
  async function doAct() {
    if (!open || !act) return;
    const base = `/companies/${facilityId}/hmo/claims/${open._id}`;
    const ok =
      act.kind === "pay"
        ? await run(() => api.post(`${base}/payments`, { amount: Number(act.amount), reference: act.note || undefined }), "Payment recorded")
        : await run(
            () =>
              api.patch(`${base}/status`, {
                status: act.kind === "approve" ? "approved" : act.kind === "query" ? "queried" : "rejected",
                amountApproved: act.kind === "approve" ? Number(act.amount) : undefined,
                note: act.note || undefined,
              }),
            "Claim updated",
          );
    if (ok) {
      setAct(null);
      setOpen(null);
    }
  }
  const setStatus = (c: any, status: string, msg: string) => run(() => api.patch(`/companies/${facilityId}/hmo/claims/${c._id}/status`, { status }), msg).then((ok) => ok && setOpen(null));

  async function download() {
    if (!batch.payerId) return showToast("Pick an HMO", "error");
    const r = await api.get(`/companies/${facilityId}/hmo/claims/export.csv`, { params: { payerId: batch.payerId, batch: batch.month }, responseType: "blob" }).catch((e) => {
      showToast(getErrorMessage(e, "Could not export"), "error");
      return null;
    });
    if (!r) return;
    const url = URL.createObjectURL(r.data);
    const a = Object.assign(document.createElement("a"), { href: url, download: `claims-${batch.month}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  }
  void API_CONFIG;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 overflow-x-auto">
          {([["ready", "Ready to claim"], ["draft", "Drafts"], ["open", "With HMO"], ["paid", "Paid"], ["rejected", "Rejected"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setView(k)} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${view === k ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900" : "bg-neutral-500/10"}`}>{l}</button>
          ))}
        </div>
      </div>

      {/* monthly batch */}
      <div className="flex flex-wrap items-end gap-2 rounded-2xl border p-3" style={{ borderColor: colors.border }}>
        <Select label="HMO" className="w-56" value={batch.payerId} onChange={(v) => setBatch({ ...batch, payerId: v })} placeholder="Select HMO" options={payers.map((p) => ({ value: p._id, label: p.name }))} />
        <MonthPicker label="Month" className="w-48" value={batch.month} onChange={(v) => setBatch({ ...batch, month: v })} />
        <ActionButton icon={<Send size={14} />} loading={busy} disabled={!batch.payerId} onClick={() => run(() => api.post(`/companies/${facilityId}/hmo/claims/submit-batch`, { payerId: batch.payerId, batch: batch.month }), "Drafts submitted")}>
          Submit month&apos;s drafts
        </ActionButton>
        <ActionButton variant="secondary" icon={<Download size={14} />} disabled={!batch.payerId} onClick={download}>Download CSV</ActionButton>
      </div>

      <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: colors.border }}>
        {view === "ready" ? (
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wide opacity-60"><tr>{["Patient", "HMO", "Visit date", "PA code", "Billed", ""].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {ready.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center opacity-60">No unclaimed HMO visits.</td></tr>}
              {ready.map((v) => (
                <tr key={v._id} className="border-t" style={{ borderColor: colors.border }}>
                  <td className="px-4 py-3 font-medium">{pname(v.patient)}<div className="text-xs font-normal opacity-60">{v.patient?.mrn}</div></td>
                  <td className="px-4 py-3">{v.hmoName || "—"}</td>
                  <td className="px-4 py-3">{fmtDate(v.createdAt)}</td>
                  <td className="px-4 py-3 font-mono text-xs">{v.paCode || <span className="font-sans opacity-50">none</span>}</td>
                  <td className="px-4 py-3">{naira(v.billed)}<div className="text-xs opacity-60">{v.invoices} bill(s)</div></td>
                  <td className="px-4 py-3 text-right"><ActionButton size="sm" icon={<FilePlus2 size={13} />} disabled={!v.invoices} onClick={() => setMake({ visit: v, diagnosis: "" })}>Create claim</ActionButton></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-xs uppercase tracking-wide opacity-60"><tr>{["Claim", "Patient", "HMO", "Claimed", "Approved / paid", "Status"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {claims.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center opacity-60">Nothing here.</td></tr>}
              {claims.map((c) => (
                <tr key={c._id} onClick={() => setOpen(c)} className="cursor-pointer border-t hover:bg-neutral-500/5" style={{ borderColor: colors.border }}>
                  <td className="px-4 py-3 font-mono text-xs">{c.claimNumber}<div className="font-sans opacity-60">{fmtDate(c.serviceDate)}</div></td>
                  <td className="px-4 py-3">{pname(c.patient)}<div className="text-xs opacity-60">{c.enrolleeId}</div></td>
                  <td className="px-4 py-3">{c.payer?.name}</td>
                  <td className="px-4 py-3">{naira(c.amountClaimed)}</td>
                  <td className="px-4 py-3">{c.amountApproved != null ? naira(c.amountApproved) : "—"}<div className="text-xs opacity-60">{naira(c.amountPaid)} paid</div></td>
                  <td className="px-4 py-3"><Badge tone={TONE[c.status]}>{c.status.replace("_", " ")}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Sheet open={!!make} title={`Create claim — ${pname(make?.visit?.patient)}`} onClose={() => setMake(null)}>
        {make && (
          <div className="space-y-3">
            <p className="text-sm opacity-70">Pulls every bill from this visit, applies the HMO&apos;s agreed prices, coverage and co-pay, and reduces what the patient owes.</p>
            <Field label="Diagnosis (ICD-10)"><input {...inp} value={make.diagnosis} onChange={(e) => setMake({ ...make, diagnosis: e.target.value })} placeholder="e.g., B54 Malaria, unspecified" /></Field>
            <ActionButton className="w-full" loading={busy} onClick={createClaim}>Create draft claim</ActionButton>
          </div>
        )}
      </Sheet>

      <Sheet open={!!open && !act} title={open ? `${open.claimNumber} · ${pname(open.patient)}` : ""} onClose={() => setOpen(null)}>
        {open && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2"><Badge tone={TONE[open.status]}>{open.status.replace("_", " ")}</Badge><span className="opacity-60">{open.payer?.name} · {open.enrolleeId}{open.paCode ? ` · PA ${open.paCode}` : ""}</span></div>
            {open.diagnosis && <div>Diagnosis: {open.diagnosis}</div>}
            {open.queryNote && <div className="rounded-xl bg-amber-500/10 p-3 text-amber-700 dark:text-amber-400">HMO query: {open.queryNote}</div>}
            <ul className="space-y-1 rounded-xl bg-neutral-500/5 p-3">
              {open.lines.map((l: any, i: number) => (
                <li key={i} className="flex justify-between gap-2"><span>{l.qty} × {l.description}</span><span>{naira(l.amount)}</span></li>
              ))}
              <li className="flex justify-between border-t pt-1 opacity-70" style={{ borderColor: colors.border }}><span>Billed</span><span>{naira(open.billed)}</span></li>
              <li className="flex justify-between opacity-70"><span>Patient co-pay</span><span>−{naira(open.copay)}</span></li>
              <li className="flex justify-between font-semibold"><span>Claimed from HMO</span><span>{naira(open.amountClaimed)}</span></li>
            </ul>
            <div className="space-y-1 text-xs opacity-70">
              {open.history.map((h: any, i: number) => <div key={i}>{fmtDate(h.at)} — {h.status.replace("_", " ")}{h.note ? `: ${h.note}` : ""}</div>)}
            </div>
            <div className="flex flex-wrap gap-2">
              {open.status === "draft" && <ActionButton size="sm" loading={busy} onClick={() => setStatus(open, "submitted", "Claim submitted")}>Submit to HMO</ActionButton>}
              {open.status === "queried" && <ActionButton size="sm" loading={busy} onClick={() => setStatus(open, "submitted", "Claim re-submitted")}>Re-submit</ActionButton>}
              {open.status === "submitted" && <ActionButton size="sm" onClick={() => setAct({ kind: "approve", amount: String(open.amountClaimed), note: "" })}>Mark approved</ActionButton>}
              {open.status === "submitted" && <ActionButton size="sm" variant="secondary" onClick={() => setAct({ kind: "query", amount: "", note: "" })}>HMO queried it</ActionButton>}
              {["submitted", "approved", "partially_paid"].includes(open.status) && <ActionButton size="sm" variant="secondary" onClick={() => setAct({ kind: "pay", amount: String((open.amountApproved ?? open.amountClaimed) - open.amountPaid), note: "" })}>Record payment</ActionButton>}
              {["submitted", "queried"].includes(open.status) && <ActionButton size="sm" variant="danger" onClick={() => setAct({ kind: "reject", amount: "", note: "" })}>Rejected</ActionButton>}
              {open.status === "rejected" && <ActionButton size="sm" variant="secondary" loading={busy} onClick={() => setStatus(open, "draft", "Back to draft")}>Fix &amp; redraft</ActionButton>}
            </div>
          </div>
        )}
      </Sheet>

      <Sheet open={!!act} title={act?.kind === "approve" ? "Approved amount" : act?.kind === "pay" ? "Payment received from HMO" : act?.kind === "query" ? "What did the HMO query?" : "Why was it rejected?"} onClose={() => setAct(null)}>
        {act && (
          <div className="space-y-3">
            {(act.kind === "approve" || act.kind === "pay") && <Field label="Amount (₦)"><input {...inp} inputMode="numeric" value={act.amount} onChange={(e) => setAct({ ...act, amount: e.target.value.replace(/[^\d.]/g, "") })} placeholder="e.g., 12000" /></Field>}
            <Field label={act.kind === "pay" ? "Bank / remittance reference" : "Note"}>
              <input {...inp} value={act.note} onChange={(e) => setAct({ ...act, note: e.target.value })} placeholder={act.kind === "pay" ? "e.g., NIP/2026/889102" : act.kind === "reject" ? "e.g., Service not covered on plan" : act.kind === "query" ? "e.g., Attach lab result for FBC" : "Optional note"} />
            </Field>
            {act.kind === "reject" && <p className="text-xs text-red-500">The bill goes back to the patient to pay.</p>}
            <ActionButton className="w-full" loading={busy} onClick={doAct}>Save</ActionButton>
          </div>
        )}
      </Sheet>
    </div>
  );
}
