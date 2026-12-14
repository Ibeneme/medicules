"use client";

import { useState } from "react";
import { Select } from "@/components/ui/pickers";
import { Building2, Pencil, Plus } from "lucide-react";
import api, { getErrorMessage } from "@/api/services";
import { useToast } from "@/contexts/toast-context";
import { useTheme } from "@/contexts/theme-context";
import { ActionButton, ToggleSwitch } from "@/components/ui/items";
import { Badge, Field, naira, Sheet, useInputClass, type Payer } from "./kit";

const TYPES: [string, string][] = [
  ["private_hmo", "Private HMO"],
  ["nhia", "NHIA"],
  ["state_scheme", "State scheme"],
  ["corporate", "Corporate / retainer"],
  ["other", "Other"],
];
const blank = { name: "", code: "", type: "private_hmo", phone: "", email: "", claimsEmail: "", portalUrl: "", coveragePercent: 100, copayPercent: 0, paRequiredAbove: 0, paymentTermsDays: 30, isActive: true };

export function PayersTab({ facilityId, payers, presets, reload }: { facilityId: string; payers: Payer[]; presets: any[]; reload: () => void }) {
  const { showToast } = useToast();
  const { colors } = useTheme();
  const inp = useInputClass();
  const [edit, setEdit] = useState<(typeof blank & { _id?: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const have = new Set(payers.map((p) => p.name));

  async function save() {
    if (!edit) return;
    setBusy(true);
    try {
      const { _id, ...body } = edit as any;
      for (const k of ["email", "claimsEmail", "portalUrl", "code", "phone"]) if (!body[k]) delete body[k];
      if (_id) await api.patch(`/companies/${facilityId}/hmo/payers/${_id}`, body);
      else await api.post(`/companies/${facilityId}/hmo/payers`, body);
      showToast(`${edit.name} saved`, "success");
      setEdit(null);
      reload();
    } catch (e) {
      showToast(getErrorMessage(e, "Could not save"), "error");
    } finally {
      setBusy(false);
    }
  }
  const num = (k: keyof typeof blank) => (v: string) => setEdit((e) => (e ? { ...e, [k]: Number(v.replace(/[^\d.]/g, "")) || 0 } : e));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm opacity-60">The HMOs and schemes your hospital is accredited with, and the terms you agreed.</p>
        <ActionButton icon={<Plus size={14} />} onClick={() => setEdit({ ...blank })}>Add HMO</ActionButton>
      </div>

      {presets.some((p) => !have.has(p.name)) && (
        <div className="rounded-2xl border p-4" style={{ borderColor: colors.border }}>
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide opacity-60">Quick add — common in Nigeria</div>
          <div className="flex flex-wrap gap-2">
            {presets.filter((p) => !have.has(p.name)).map((p) => (
              <button key={p.code} onClick={() => setEdit({ ...blank, ...p })} className="rounded-full border px-3 py-1.5 text-xs font-medium hover:bg-neutral-500/10" style={{ borderColor: colors.border }}>
                + {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {payers.length === 0 ? (
        <div className="rounded-2xl border p-10 text-center text-sm opacity-60" style={{ borderColor: colors.border }}>No HMOs yet. Add the ones you work with to start registering enrollees.</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {payers.map((p) => (
            <div key={p._id} className="rounded-2xl border p-4" style={{ borderColor: colors.border, background: colors.shadeBg }}>
              <div className="flex items-start gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-neutral-500/10"><Building2 size={18} /></div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{p.name}</div>
                  <div className="text-xs opacity-60">{TYPES.find((t) => t[0] === p.type)?.[1]} {p.code ? `· ${p.code}` : ""}</div>
                </div>
                {!p.isActive && <Badge tone="grey">Inactive</Badge>}
                <button onClick={() => setEdit({ ...blank, ...(p as any) })} aria-label={`Edit ${p.name}`} className="opacity-60 hover:opacity-100"><Pencil size={15} /></button>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[["Covers", `${p.coveragePercent}%`], ["Co-pay", `${p.copayPercent}%`], ["Pays in", `${p.paymentTermsDays}d`]].map(([l, v]) => (
                  <div key={l} className="rounded-xl bg-neutral-500/5 py-2">
                    <div className="text-sm font-bold">{v}</div>
                    <div className="text-[11px] opacity-60">{l}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-between text-xs opacity-70">
                <span>{p.enrollees ?? 0} enrollees · {p.openClaims ?? 0} open claims</span>
                <span className="font-semibold">{naira(p.outstanding)} owed</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Sheet open={!!edit} title={edit?._id ? `Edit ${edit.name}` : "Add HMO"} onClose={() => setEdit(null)}>
        {edit && (
          <div className="space-y-3">
            <Field label="Name"><input {...inp} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="e.g., Hygeia HMO" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Code"><input {...inp} value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase() })} placeholder="e.g., HYG" /></Field>
              <Field label="Type">
                <Select value={edit.type} onChange={(v) => setEdit({ ...edit, type: v })} options={TYPES.map(([k, l]) => ({ value: k, label: l }))} />
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label="HMO covers (%)"><input {...inp} inputMode="numeric" value={edit.coveragePercent} onChange={(e) => num("coveragePercent")(e.target.value)} placeholder="e.g., 100" /></Field>
              <Field label="Patient co-pay (%)"><input {...inp} inputMode="numeric" value={edit.copayPercent} onChange={(e) => num("copayPercent")(e.target.value)} placeholder="e.g., 10" /></Field>
              <Field label="Pays within (days)"><input {...inp} inputMode="numeric" value={edit.paymentTermsDays} onChange={(e) => num("paymentTermsDays")(e.target.value)} placeholder="e.g., 30" /></Field>
            </div>
            <Field label="PA code needed for bills above (₦) — 0 means always">
              <input {...inp} inputMode="numeric" value={edit.paRequiredAbove} onChange={(e) => num("paRequiredAbove")(e.target.value)} placeholder="e.g., 20000" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Phone"><input {...inp} value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} placeholder="e.g., 0700 000 0000" /></Field>
              <Field label="Claims email"><input {...inp} value={edit.claimsEmail} onChange={(e) => setEdit({ ...edit, claimsEmail: e.target.value })} placeholder="e.g., claims@hmo.ng" /></Field>
            </div>
            <Field label="Provider portal link"><input {...inp} value={edit.portalUrl} onChange={(e) => setEdit({ ...edit, portalUrl: e.target.value })} placeholder="e.g., https://portal.hmo.ng" /></Field>
            <ToggleSwitch checked={edit.isActive} onChange={(v) => setEdit({ ...edit, isActive: v })} label="Accepting this HMO" />
            <ActionButton className="w-full" loading={busy} onClick={save}>Save</ActionButton>
          </div>
        )}
      </Sheet>
    </div>
  );
}
