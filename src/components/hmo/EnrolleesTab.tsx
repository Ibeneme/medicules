"use client";

import { useCallback, useEffect, useState } from "react";
import { DatePicker, Select } from "@/components/ui/pickers";
import { BadgeCheck, Plus, Search, ShieldAlert } from "lucide-react";
import api, { getErrorMessage } from "@/api/services";
import { useToast } from "@/contexts/toast-context";
import { useTheme } from "@/contexts/theme-context";
import { ActionButton } from "@/components/ui/items";
import { Badge, Field, fmtDate, PatientPicker, pname, Sheet, useInputClass, type Payer } from "./kit";

export function EnrolleesTab({ facilityId, payers, onRequestPA }: { facilityId: string; payers: Payer[]; onRequestPA: (cover: any) => void }) {
  const { showToast } = useToast();
  const { colors } = useTheme();
  const inp = useInputClass();
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [form, setForm] = useState<any | null>(null);
  const [patient, setPatient] = useState<{ _id: string; label: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.get(`/companies/${facilityId}/hmo/covers`, { params: { search: q.trim() || undefined } }).then((r) => setRows(r.data.data)).catch(() => {});
  }, [facilityId, q]);
  useEffect(() => {
    const h = setTimeout(load, 250);
    return () => clearTimeout(h);
  }, [load]);

  async function save() {
    if (!form) return;
    if (!form._id && !patient) return showToast("Pick the patient", "error");
    if (!form.payer) return showToast("Pick the HMO", "error");
    setBusy(true);
    try {
      const body: any = { ...form, patient: form._id ? form.patient._id : patient!._id };
      delete body._id;
      for (const k of ["plan", "employer", "validFrom", "validTo"]) if (!body[k]) delete body[k];
      if (form._id) await api.patch(`/companies/${facilityId}/hmo/covers/${form._id}`, body);
      else await api.post(`/companies/${facilityId}/hmo/covers`, body);
      showToast("Enrollee saved", "success");
      setForm(null);
      setPatient(null);
      load();
    } catch (e) {
      showToast(getErrorMessage(e, "Could not save"), "error");
    } finally {
      setBusy(false);
    }
  }
  async function verify(c: any) {
    try {
      const r = await api.post(`/companies/${facilityId}/hmo/covers/${c._id}/verify`);
      if (r.data.data.ok) showToast(`${pname(c.patient)} is eligible today`, "success");
      else showToast(r.data.data.problem, "error");
      load();
    } catch (e) {
      showToast(getErrorMessage(e, "Could not verify"), "error");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input {...inp} className={`${inp.className} pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by patient name, MRN or enrollee ID..." />
        </label>
        <ActionButton icon={<Plus size={14} />} disabled={!payers.length} onClick={() => setForm({ payer: payers.find((p) => p.isActive)?._id ?? "", enrolleeId: "", plan: "", relationship: "principal", employer: "", validFrom: "", validTo: "", status: "active" })}>
          Register enrollee
        </ActionButton>
      </div>
      {!payers.length && <p className="text-sm opacity-60">Add an HMO first (HMOs tab).</p>}

      <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: colors.border }}>
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wide opacity-60">
            <tr>{["Patient", "HMO / plan", "Enrollee ID", "Valid until", "Status", ""].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center opacity-60">No enrollees yet.</td></tr>}
            {rows.map((c) => (
              <tr key={c._id} className="border-t" style={{ borderColor: colors.border }}>
                <td className="px-4 py-3"><div className="font-medium">{pname(c.patient)}</div><div className="text-xs opacity-60">{c.patient?.mrn} · {c.relationship}</div></td>
                <td className="px-4 py-3"><div>{c.payer?.name}</div><div className="text-xs opacity-60">{c.plan || "—"}</div></td>
                <td className="px-4 py-3 font-mono text-xs">{c.enrolleeId}</td>
                <td className="px-4 py-3">{fmtDate(c.validTo)}</td>
                <td className="px-4 py-3">
                  {c.usable ? (
                    <span className="flex items-center gap-1"><Badge tone="green">Eligible</Badge>{c.verifiedAt && <span className="text-[11px] opacity-50" title={`Verified ${fmtDate(c.verifiedAt)}`}><BadgeCheck size={13} /></span>}</span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs text-red-500"><ShieldAlert size={13} /> {c.problem}</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <ActionButton size="sm" variant="secondary" onClick={() => verify(c)}>Verify</ActionButton>
                    <ActionButton size="sm" variant="secondary" disabled={!c.usable} onClick={() => onRequestPA(c)}>Request PA</ActionButton>
                    <ActionButton size="sm" variant="ghost" onClick={() => setForm({ ...c, payer: c.payer?._id, validFrom: c.validFrom?.slice(0, 10) ?? "", validTo: c.validTo?.slice(0, 10) ?? "" })}>Edit</ActionButton>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Sheet open={!!form} title={form?._id ? "Edit enrollee" : "Register enrollee"} onClose={() => { setForm(null); setPatient(null); }}>
        {form && (
          <div className="space-y-3">
            <Field label="Patient">{form._id ? <div className="rounded-xl border px-3 py-2.5 text-sm" style={inp.style}>{pname(form.patient)}</div> : <PatientPicker facilityId={facilityId} value={patient} onChange={setPatient} />}</Field>
            <Field label="HMO">
              <Select value={form.payer} onChange={(v) => setForm({ ...form, payer: v })} placeholder="Select HMO" options={payers.filter((p) => p.isActive).map((p) => ({ value: p._id, label: p.name, hint: `${p.coveragePercent}% covered${p.copayPercent ? ` · ${p.copayPercent}% co-pay` : ""}` }))} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Enrollee / NHIA ID"><input {...inp} value={form.enrolleeId} onChange={(e) => setForm({ ...form, enrolleeId: e.target.value.toUpperCase() })} placeholder="e.g., HYG/12345/A" /></Field>
              <Field label="Plan"><input {...inp} value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })} placeholder="e.g., Gold" /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Relationship">
                <Select value={form.relationship} onChange={(v) => setForm({ ...form, relationship: v })} options={["principal", "spouse", "child", "other"].map((r) => ({ value: r, label: r[0].toUpperCase() + r.slice(1) }))} />
              </Field>
              <Field label="Employer"><input {...inp} value={form.employer} onChange={(e) => setForm({ ...form, employer: e.target.value })} placeholder="e.g., MTN Nigeria" /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <DatePicker label="Valid from" value={form.validFrom} onChange={(v) => setForm({ ...form, validFrom: v })} placeholder="Start date" max={form.validTo || undefined} />
              <DatePicker label="Valid until" value={form.validTo} onChange={(v) => setForm({ ...form, validTo: v })} placeholder="End date" min={form.validFrom || undefined} />
            </div>
            <Field label="Status">
              <Select value={form.status} onChange={(v) => setForm({ ...form, status: v })} options={["active", "suspended", "expired"].map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))} />
            </Field>
            <ActionButton className="w-full" loading={busy} onClick={save}>Save</ActionButton>
          </div>
        )}
      </Sheet>
    </div>
  );
}
