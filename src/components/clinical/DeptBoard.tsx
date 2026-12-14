"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Loader2, Save, Search } from "lucide-react";
import { useAppDispatch } from "@/api/hooks";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useToast } from "@/contexts/toast-context";
import { useTheme } from "@/contexts/theme-context";
import {
  closeVisit,
  referVisit,
  saveDeptRecord,
  LOCATION_LABEL,
  type BoardVisit,
  type QueuePriority,
  type VisitLocation,
} from "@/api/slices/visitsSlice";
import {
  ActionButton,
  ConfirmModal,
  CustomDropdown,
  CustomPopupDatePicker,
  TextField,
  UserAvatar,
  useUi,
  type ConfirmState,
} from "@/components/ui/items";
import { PriorityBadge, VitalsStrip, ageFrom, fullName, useBoard, useStaff, waitTime } from "./shared";

/* One simple board for every department the doctor can refer to (ER, ANC, Theatre, Ward). */

export type DeptField = {
  key: string;
  label: string;
  type: "text" | "number" | "textarea" | "select" | "date" | "staff";
  placeholder: string;
  options?: { value: string; label: string }[];
  /** show this field's value on the list row */
  summary?: boolean;
};

export type DeptAction = {
  label: string;
  tone?: "primary" | "secondary" | "danger";
  /** refer to another board, or close the visit (discharge) */
  to?: VisitLocation;
  close?: boolean;
  confirm?: string;
};

export type DeptConfig = {
  location: VisitLocation;
  title: string;
  subtitle: string;
  fields: DeptField[];
  actions: DeptAction[];
  /** derive values (e.g. EDD from LMP) before save */
  derive?: (r: Record<string, string>) => Record<string, string>;
  /** colour the row by a field value (e.g. ER acuity) */
  tone?: (r: Record<string, unknown>) => QueuePriority | undefined;
  empty: string;
};

export default function DeptBoard({ config }: { config: DeptConfig }) {
  const dispatch = useAppDispatch();
  const { facilityId } = useFacilityId();
  const { showToast } = useToast();
  const { colors, primaryColor } = useTheme();
  const ui = useUi();
  const staff = useStaff(facilityId);
  const { items, loading, reload } = useBoard(facilityId, "all", config.location);

  const [q, setQ] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState>(null);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? items.filter((v) => [fullName(v.patient), v.patient?.mrn].some((x) => x?.toLowerCase().includes(t))) : items;
  }, [items, q]);
  const active = items.find((v) => v._id === activeId) ?? null;

  useEffect(() => {
    if (!activeId && items.length) setActiveId(items[0]._id);
  }, [items, activeId]);

  useEffect(() => {
    const rec = (active?.deptRecords?.[config.location] ?? {}) as Record<string, unknown>;
    const f: Record<string, string> = {};
    config.fields.forEach((fd) => (f[fd.key] = rec[fd.key] == null ? "" : String(rec[fd.key])));
    setForm(f);
    // re-seed only when the selected patient changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  const staffOptions = staff.map((s) => ({ value: s._id, label: fullName(s) }));
  const staffName = (id: unknown) => staff.find((s) => s._id === id) ? fullName(staff.find((s) => s._id === id)) : String(id ?? "");

  async function save(silent = false) {
    if (!facilityId || !active) return false;
    const values = config.derive ? { ...form, ...config.derive(form) } : form;
    const record: Record<string, string | number | null> = {};
    config.fields.forEach((fd) => {
      const v = values[fd.key];
      record[fd.key] = v === "" || v == null ? null : fd.type === "number" ? Number(v) : v;
    });
    setSaving(true);
    const r = await dispatch(saveDeptRecord({ facilityId, visitId: active._id, dept: config.location, record }));
    setSaving(false);
    if (saveDeptRecord.fulfilled.match(r)) {
      setForm(values);
      if (!silent) showToast("Saved", "success");
      return true;
    }
    showToast(r.payload ?? "Could not save", "error");
    return false;
  }

  async function runAction(a: DeptAction) {
    if (!facilityId || !active) return;
    if (!(await save(true))) return;
    if (a.close) {
      const r = await dispatch(closeVisit({ facilityId, visitId: active._id, cancelled: false }));
      if (closeVisit.fulfilled.match(r)) showToast(`${fullName(active.patient)} discharged`, "success");
      else showToast(r.payload ?? "Could not discharge", "error");
    } else if (a.to) {
      const r = await dispatch(
        referVisit({
          facilityId,
          visitId: active._id,
          destination: a.to,
          urgency: active.priority,
          reason: `${a.label} from ${LOCATION_LABEL[config.location]}`,
        }),
      );
      if (referVisit.fulfilled.match(r)) showToast(`${fullName(active.patient)} moved to ${LOCATION_LABEL[a.to]}`, "success");
      else showToast(r.payload ?? "Could not move the patient", "error");
    }
    setActiveId(null);
    void reload();
  }

  function trigger(a: DeptAction) {
    if (!a.confirm) return void runAction(a);
    setConfirm({
      title: a.label,
      message: a.confirm,
      confirmLabel: a.label,
      tone: a.tone === "danger" ? "danger" : "primary",
      onConfirm: () => runAction(a),
    });
  }

  const card = { background: colors.shadeBg, borderColor: colors.border };
  const toneBorder: Record<QueuePriority, string> = { emergency: "#ef4444", urgent: "#eab308", routine: "#22c55e" };

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4 md:p-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold sm:text-xl">{config.title}</h1>
          <p className="text-sm opacity-60">{config.subtitle}</p>
        </div>
        <label className="relative w-full sm:max-w-xs">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name or MRN..."
            className="w-full rounded-full border bg-transparent py-2 pl-9 pr-3 text-sm outline-none"
            style={{ borderColor: colors.border }}
          />
        </label>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        {/* list */}
        <section className="rounded-2xl border p-3" style={card}>
          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="animate-spin opacity-50" /></div>
          ) : rows.length === 0 ? (
            <p className="py-12 text-center text-sm opacity-60">{config.empty}</p>
          ) : (
            <ul className="space-y-2">
              {rows.map((v) => {
                const rec = (v.deptRecords?.[config.location] ?? {}) as Record<string, unknown>;
                const tone = config.tone?.(rec) ?? v.priority;
                return (
                  <li key={v._id}>
                    <button
                      onClick={() => setActiveId(v._id)}
                      className="w-full rounded-xl border border-l-4 px-3 py-2.5 text-left transition"
                      style={{
                        // longhands only: a shorthand borderColor would wipe the acuity stripe on re-render
                        borderTopColor: activeId === v._id ? primaryColor : colors.border,
                        borderRightColor: activeId === v._id ? primaryColor : colors.border,
                        borderBottomColor: activeId === v._id ? primaryColor : colors.border,
                        borderLeftColor: toneBorder[tone],
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <UserAvatar user={v.patient} />
                        <span className="font-semibold">{fullName(v.patient)}</span>
                        <PriorityBadge priority={tone} />
                        <span className="ml-auto text-[11px] opacity-50">{waitTime(v.checkedInAt)}</span>
                      </div>
                      <div className="mt-1 truncate text-xs opacity-60">
                        {v.patient?.mrn} · {ageFrom(v.patient?.dateOfBirth)} · {v.patient?.gender ?? "—"}
                        {config.fields
                          .filter((f) => f.summary && rec[f.key] != null && rec[f.key] !== "")
                          .map((f) => ` · ${f.label}: ${f.type === "staff" ? staffName(rec[f.key]) : f.type === "date" ? new Date(String(rec[f.key])).toLocaleDateString() : rec[f.key]}`)
                          .join("")}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* editor */}
        <section className="rounded-2xl border p-5" style={card}>
          {!active ? (
            <p className="py-12 text-center text-sm opacity-60">Select a patient.</p>
          ) : (
            <Editor
              active={active}
              config={config}
              form={form}
              setForm={setForm}
              staffOptions={staffOptions}
              saving={saving}
              onSave={() => void save()}
              onAction={trigger}
            />
          )}
        </section>
      </div>

      <ConfirmModal state={confirm} busy={saving} onCancel={() => setConfirm(null)} onConfirm={() => { const c = confirm; setConfirm(null); void c?.onConfirm(); }} ui={ui} />
    </div>
  );
}

function Editor({
  active,
  config,
  form,
  setForm,
  staffOptions,
  saving,
  onSave,
  onAction,
}: {
  active: BoardVisit;
  config: DeptConfig;
  form: Record<string, string>;
  setForm: (f: (s: Record<string, string>) => Record<string, string>) => void;
  staffOptions: { value: string; label: string }[];
  saving: boolean;
  onSave: () => void;
  onAction: (a: DeptAction) => void;
}) {
  const set = (k: string) => (v: string) => setForm((s) => ({ ...s, [k]: v }));
  const lastReferral = active.referrals[active.referrals.length - 1];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-lg font-semibold">{fullName(active.patient)}</div>
          <div className="text-xs opacity-60">
            {active.patient?.mrn} · {active.chiefComplaint || "No complaint recorded"}
          </div>
        </div>
        <Link href={`/dashboard/doctor/${active._id}`} className="text-xs font-semibold underline-offset-2 hover:underline">
          Open full record →
        </Link>
      </div>
      {lastReferral && (
        <div className="rounded-xl bg-neutral-500/10 p-2.5 text-xs">
          <b>Referred:</b> {lastReferral.reason}
          {lastReferral.note ? ` — ${lastReferral.note}` : ""}
        </div>
      )}
      <VitalsStrip vitals={active.vitals} />

      <div className="grid gap-3 md:grid-cols-2">
        {config.fields.map((f) => {
          const wide = f.type === "textarea";
          const el =
            f.type === "select" ? (
              <CustomDropdown label={f.label} value={form[f.key] ?? ""} onChange={set(f.key)} options={f.options ?? []} searchable={(f.options?.length ?? 0) > 5} placeholder={f.placeholder} />
            ) : f.type === "staff" ? (
              <CustomDropdown label={f.label} value={form[f.key] ?? ""} onChange={set(f.key)} options={staffOptions} searchable={staffOptions.length > 5} placeholder={f.placeholder} />
            ) : f.type === "date" ? (
              <CustomPopupDatePicker label={f.label} value={form[f.key] ?? ""} onChange={set(f.key)} placeholder={f.placeholder} />
            ) : f.type === "number" ? (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold opacity-70">{f.label}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={form[f.key] ?? ""}
                  onChange={(e) => set(f.key)(e.target.value)}
                  placeholder={f.placeholder}
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
                />
              </label>
            ) : (
              <TextField label={f.label} value={form[f.key] ?? ""} onChange={set(f.key)} placeholder={f.placeholder} multiline={wide} rows={3} />
            );
          return (
            <div key={f.key} className={wide ? "md:col-span-2" : ""}>
              {el}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t pt-4" style={{ borderColor: "rgba(127,127,127,0.2)" }}>
        <ActionButton variant="secondary" icon={<Save size={14} />} loading={saving} onClick={onSave}>
          Save
        </ActionButton>
        {config.actions.map((a) => (
          <ActionButton key={a.label} variant={a.tone ?? "primary"} disabled={saving} onClick={() => onAction(a)}>
            {a.label}
          </ActionButton>
        ))}
      </div>
    </div>
  );
}
