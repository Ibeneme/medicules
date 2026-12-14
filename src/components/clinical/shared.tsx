"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, HeartPulse, Send, UserPlus } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { useToast } from "@/contexts/toast-context";
import { fetchFacilityMembers } from "@/api/slices/facilitiesSlice";
import { addPatientVital } from "@/api/slices/patientsSlice";
import {
  assignDoctors,
  fetchBoard,
  referVisit,
  LOCATION_LABEL,
  type BoardScope,
  type BoardVisit,
  type PatientLite,
  type PersonLite,
  type QueuePriority,
  type VisitLocation,
  type VisitVitals,
} from "@/api/slices/visitsSlice";
import { useQueueSocket } from "@/hooks/useQueueSocket";
import {
  ActionButton,
  CustomDropdown,
  CustomSearchableMultiStaffDropdown,
  Modal,
  TextField,
  useUi,
} from "@/components/ui/items";

/** sessionStorage key for the doctor queue (tab, search, scroll) — restored by "← Back to Queue". */
export const QUEUE_STATE_KEY = "medicules.doctorQueue";

/* ────────────────────────────── formatting ────────────────────────────── */

export function fullName(p?: PersonLite | PatientLite | string | null): string {
  if (!p || typeof p === "string") return "Unknown";
  return [p.firstName, p.lastName].filter(Boolean).join(" ") || p.email || "Unknown";
}

export function ageFrom(dob?: string): string {
  if (!dob) return "—";
  const d = new Date(dob);
  if (Number.isNaN(+d)) return "—";
  const years = Math.floor((Date.now() - +d) / (365.25 * 24 * 3600 * 1000));
  return `${years}y`;
}

export function waitTime(since?: string): string {
  if (!since) return "—";
  const mins = Math.max(0, Math.round((Date.now() - +new Date(since)) / 60000));
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

/* ────────────────────────────── badges ────────────────────────────── */

const PRIORITY_TONE: Record<QueuePriority, { bg: string; fg: string; label: string }> = {
  emergency: { bg: "rgba(239,68,68,0.14)", fg: "#dc2626", label: "Emergency" },
  urgent: { bg: "rgba(234,179,8,0.16)", fg: "#b45309", label: "Urgent" },
  routine: { bg: "rgba(34,197,94,0.14)", fg: "#16a34a", label: "Routine" },
};

export function PriorityBadge({ priority = "routine" }: { priority?: QueuePriority }) {
  const t = PRIORITY_TONE[priority] ?? PRIORITY_TONE.routine;
  return (
    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: t.bg, color: t.fg }}>
      {t.label}
    </span>
  );
}

const STATUS_LABEL: Record<string, string> = {
  checked_in: "Checked in",
  waiting_triage: "Waiting for vitals",
  waiting_doctor: "Ready for doctor",
  with_doctor: "With doctor",
  admitted: "Admitted",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function StatusBadge({ status }: { status: string }) {
  const waiting = status === "checked_in" || status === "waiting_triage";
  const ready = status === "waiting_doctor" || status === "with_doctor" || status === "completed";
  const fg = waiting ? "#b45309" : ready ? "#16a34a" : "#6b7280";
  const bg = waiting ? "rgba(234,179,8,0.16)" : ready ? "rgba(34,197,94,0.14)" : "rgba(107,114,128,0.14)";
  return (
    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: bg, color: fg }}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

/* ────────────────────────────── vitals ranges ────────────────────────────── */

type Range = { low?: number; high?: number };
const RANGES: Record<string, Range> = {
  bpSystolic: { low: 90, high: 140 },
  bpDiastolic: { low: 60, high: 90 },
  pulse: { low: 50, high: 110 },
  temperatureC: { low: 35.5, high: 37.9 },
  respiratoryRate: { low: 10, high: 22 },
  spo2: { low: 94 },
  painScore: { high: 6 },
};

export function isAbnormal(key: string, value?: number): boolean {
  if (value == null || Number.isNaN(value)) return false;
  const r = RANGES[key];
  if (!r) return false;
  return (r.low != null && value < r.low) || (r.high != null && value > r.high);
}

export function hasVitals(v?: VisitVitals): boolean {
  return !!v?.recordedAt;
}

function Cell({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <div className="min-w-[56px]">
      <div className="text-[10px] uppercase tracking-wide opacity-50">{label}</div>
      <div className="text-sm font-semibold" style={bad ? { color: "#dc2626" } : undefined}>
        {value}
        {bad && <AlertTriangle size={11} className="ml-1 inline -translate-y-px" />}
      </div>
    </div>
  );
}

/** Compact vitals strip with red abnormal indicators. `compact` = BP · Temp · SpO₂ only. */
export function VitalsStrip({ vitals, compact = false }: { vitals?: VisitVitals; compact?: boolean }) {
  if (!hasVitals(vitals)) return <span className="text-xs font-medium text-amber-600">No vitals yet</span>;
  const v = vitals!;
  const bp = v.bpSystolic != null ? `${v.bpSystolic}/${v.bpDiastolic ?? "—"}` : "—";
  const bpBad = isAbnormal("bpSystolic", v.bpSystolic) || isAbnormal("bpDiastolic", v.bpDiastolic);
  if (compact) {
    return (
      <div className="flex gap-3 text-xs">
        <span style={bpBad ? { color: "#dc2626", fontWeight: 600 } : undefined}>BP {bp}</span>
        <span style={isAbnormal("temperatureC", v.temperatureC) ? { color: "#dc2626", fontWeight: 600 } : undefined}>
          {v.temperatureC ?? "—"}°C
        </span>
        <span style={isAbnormal("spo2", v.spo2) ? { color: "#dc2626", fontWeight: 600 } : undefined}>SpO₂ {v.spo2 ?? "—"}%</span>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2">
      <Cell label="BP" value={bp} bad={bpBad} />
      <Cell label="Pulse" value={v.pulse != null ? `${v.pulse} bpm` : "—"} bad={isAbnormal("pulse", v.pulse)} />
      <Cell label="Temp" value={v.temperatureC != null ? `${v.temperatureC}°C` : "—"} bad={isAbnormal("temperatureC", v.temperatureC)} />
      <Cell label="Resp" value={v.respiratoryRate != null ? `${v.respiratoryRate}/min` : "—"} bad={isAbnormal("respiratoryRate", v.respiratoryRate)} />
      <Cell label="SpO₂" value={v.spo2 != null ? `${v.spo2}%` : "—"} bad={isAbnormal("spo2", v.spo2)} />
      <Cell label="Weight" value={v.weightKg != null ? `${v.weightKg} kg` : "—"} />
      <Cell label="Height" value={v.heightCm != null ? `${v.heightCm} cm` : "—"} />
      <Cell label="Pain" value={v.painScore != null ? `${v.painScore}/10` : "—"} bad={isAbnormal("painScore", v.painScore)} />
    </div>
  );
}

/* ────────────────────────────── data hooks ────────────────────────────── */

/** Live board for one scope/location; refetches on every queue socket event. */
export function useBoard(facilityId: string | undefined, scope: BoardScope, location?: VisitLocation) {
  const dispatch = useAppDispatch();
  const liveTick = useAppSelector((s) => s.visits.liveTick);
  const [items, setItems] = useState<BoardVisit[]>([]);
  const [loading, setLoading] = useState(true);
  useQueueSocket(facilityId);

  // Socket events and local actions can reload at the same time; only the
  // newest request may write, so an older response can't overwrite fresh data.
  const seq = useRef(0);
  const reload = useCallback(async () => {
    if (!facilityId) return;
    const mine = ++seq.current;
    const res = await dispatch(fetchBoard({ facilityId, scope, location }));
    if (mine !== seq.current) return;
    if (fetchBoard.fulfilled.match(res)) setItems(res.payload);
    setLoading(false);
  }, [dispatch, facilityId, scope, location]);

  useEffect(() => {
    setLoading(true);
    void reload();
  }, [reload, liveTick]);

  return { items, loading, reload };
}

/** Facility staff for doctor pickers (loads once). */
export function useStaff(facilityId: string | undefined) {
  const dispatch = useAppDispatch();
  const members = useAppSelector((s) => s.facilities.members) as any[];
  useEffect(() => {
    if (facilityId && members.length === 0) void dispatch(fetchFacilityMembers(facilityId));
  }, [dispatch, facilityId, members.length]);
  // normalise: members may be {user:{…}} or flat users
  return members.map((m: any) => {
    const u = m?.user && typeof m.user === "object" ? m.user : m;
    return { ...u, _id: u?._id ?? u?.id ?? m?._id, role: m?.role ?? u?.role, department: m?.department };
  });
}

/* ────────────────────────────── modals ────────────────────────────── */

export function AssignDoctorModal({
  open,
  onClose,
  facilityId,
  visit,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  facilityId: string;
  visit: BoardVisit | null;
  onDone?: () => void;
}) {
  const dispatch = useAppDispatch();
  const ui = useUi();
  const { showToast } = useToast();
  const staff = useStaff(facilityId);
  const [doctorIds, setDoctorIds] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open && visit) {
      setDoctorIds(visit.assignedDoctors.map((d) => d._id));
      setNote("");
    }
  }, [open, visit]);

  async function submit() {
    if (!visit) return;
    if (doctorIds.length === 0) return showToast("Pick at least one doctor", "error");
    setBusy(true);
    const res = await dispatch(assignDoctors({ facilityId, visitId: visit._id, doctorIds, note }));
    setBusy(false);
    if (assignDoctors.fulfilled.match(res)) {
      const names = staff.filter((s) => doctorIds.includes(s._id)).map((s) => fullName(s)).join(", ");
      showToast(`${fullName(visit.patient)} assigned to ${names || "doctor"}`, "success");
      onDone?.();
      onClose();
    } else {
      showToast(res.payload ?? "Could not assign", "error");
    }
  }

  const reassigning = (visit?.assignedDoctors.length ?? 0) > 0;
  return (
    <Modal open={open} onClose={onClose} title={reassigning ? "Reassign / transfer patient" : "Assign doctor"} ui={ui}>
      <div className="space-y-4">
        <p className="text-sm opacity-70">
          {fullName(visit?.patient)} · {visit?.patient?.mrn}
        </p>
        <CustomSearchableMultiStaffDropdown
          label="Doctor(s) on this patient"
          value={doctorIds}
          members={staff}
          onChange={setDoctorIds}
          placeholder="Select attending doctor(s)..."
        />
        <TextField
          label="Handoff note (optional)"
          value={note}
          onChange={setNote}
          multiline
          rows={3}
          placeholder="e.g., Febrile since morning, MP pending — please review results."
        />
        <div className="flex justify-end gap-2">
          <ActionButton variant="secondary" onClick={onClose}>
            Cancel
          </ActionButton>
          <ActionButton icon={<UserPlus size={14} />} loading={busy} onClick={submit}>
            {reassigning ? "Reassign" : "Assign"}
          </ActionButton>
        </div>
      </div>
    </Modal>
  );
}

const DESTINATIONS: VisitLocation[] = ["emergency", "maternity", "theatre", "ward", "external", "opd"];

export function ReferModal({
  open,
  onClose,
  facilityId,
  visit,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  facilityId: string;
  visit: BoardVisit | null;
  onDone?: (destination: VisitLocation) => void;
}) {
  const dispatch = useAppDispatch();
  const ui = useUi();
  const { showToast } = useToast();
  const [destination, setDestination] = useState<VisitLocation | "">("");
  const [urgency, setUrgency] = useState<QueuePriority>("routine");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setDestination("");
      setUrgency("routine");
      setReason("");
      setNote("");
    }
  }, [open]);

  async function submit() {
    if (!visit) return;
    if (!destination) return showToast("Choose where the patient is going", "error");
    if (reason.trim().length < 3) return showToast("Add the clinical reason", "error");
    setBusy(true);
    const res = await dispatch(referVisit({ facilityId, visitId: visit._id, destination, urgency, reason, note }));
    setBusy(false);
    if (referVisit.fulfilled.match(res)) {
      showToast(`${fullName(visit.patient)} moved to ${LOCATION_LABEL[destination]}`, "success");
      onDone?.(destination);
      onClose();
    } else {
      showToast(res.payload ?? "Could not refer", "error");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Refer / move patient" ui={ui}>
      <div className="space-y-4">
        <p className="text-sm opacity-70">
          {fullName(visit?.patient)} · currently in {visit ? LOCATION_LABEL[visit.location ?? "opd"] : "—"}
        </p>
        <CustomDropdown
          label="Destination"
          value={destination}
          onChange={(v) => setDestination(v as VisitLocation)}
          placeholder="Select department..."
          options={DESTINATIONS.filter((d) => d !== visit?.location).map((d) => ({ value: d, label: LOCATION_LABEL[d] }))}
        />
        <CustomDropdown
          label="Urgency"
          value={urgency}
          onChange={(v) => setUrgency(v as QueuePriority)}
          placeholder="Select urgency..."
          options={[
            { value: "routine", label: "Routine" },
            { value: "urgent", label: "Urgent" },
            { value: "emergency", label: "Emergency" },
          ]}
        />
        <TextField
          label="Clinical reason"
          value={reason}
          onChange={setReason}
          multiline
          rows={3}
          placeholder="e.g., Suspected appendicitis — needs surgical review."
        />
        <TextField label="Note for receiving team (optional)" value={note} onChange={setNote} placeholder="e.g., NPO since 8am, IV line in situ." />
        {destination === "external" && (
          <p className="rounded-lg bg-amber-500/10 p-2 text-xs text-amber-700">
            External referral closes this visit here. Print or send the referral letter from the patient record.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <ActionButton variant="secondary" onClick={onClose}>
            Cancel
          </ActionButton>
          <ActionButton icon={<Send size={14} />} loading={busy} onClick={submit}>
            Move patient
          </ActionButton>
        </div>
      </div>
    </Modal>
  );
}

/* ────────────────────────────── quick vitals form ────────────────────────────── */

const VITAL_FIELDS: { key: keyof VisitVitals; label: string; placeholder: string; step?: string }[] = [
  { key: "bpSystolic", label: "BP systolic", placeholder: "e.g., 120" },
  { key: "bpDiastolic", label: "BP diastolic", placeholder: "e.g., 80" },
  { key: "pulse", label: "Pulse (bpm)", placeholder: "e.g., 78" },
  { key: "temperatureC", label: "Temp (°C)", placeholder: "e.g., 36.8", step: "0.1" },
  { key: "respiratoryRate", label: "Resp rate (/min)", placeholder: "e.g., 16" },
  { key: "spo2", label: "SpO₂ (%)", placeholder: "e.g., 98" },
  { key: "weightKg", label: "Weight (kg)", placeholder: "e.g., 68.5", step: "0.1" },
  { key: "heightCm", label: "Height (cm)", placeholder: "e.g., 165" },
  { key: "painScore", label: "Pain (0–10)", placeholder: "e.g., 3" },
];

/** Records vitals against the visit (lifts the vitals gate) — used by Triage and the doctor's inline banner. */
export function QuickVitalsForm({
  facilityId,
  visit,
  onSaved,
  compact = false,
}: {
  facilityId: string;
  visit: { _id: string; patient: PatientLite | string };
  onSaved?: () => void;
  compact?: boolean;
}) {
  const dispatch = useAppDispatch();
  const ui = useUi();
  const { showToast } = useToast();
  const [form, setForm] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    const payload: Record<string, number | string> = {};
    for (const f of VITAL_FIELDS) {
      const raw = form[f.key as string];
      if (raw !== undefined && raw !== "") payload[f.key as string] = Number(raw);
    }
    if (payload.bpSystolic == null || payload.pulse == null || payload.temperatureC == null) {
      return showToast("BP, pulse and temperature are required", "error");
    }
    const patientId = typeof visit.patient === "string" ? visit.patient : visit.patient._id;
    setBusy(true);
    const res = await dispatch(
      addPatientVital({ facilityId, patientId, payload: { ...payload, notes: notes || undefined, visitId: visit._id } as any }),
    );
    setBusy(false);
    if (addPatientVital.fulfilled.match(res)) {
      showToast("Vitals recorded — patient is ready for the doctor", "success");
      setForm({});
      setNotes("");
      onSaved?.();
    } else {
      showToast((res.payload as string) ?? "Could not save vitals", "error");
    }
  }

  const input = "w-full rounded-xl border px-3 py-2 text-sm outline-none bg-transparent";
  return (
    <div className="space-y-3">
      <div className={`grid gap-3 ${compact ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-5" : "grid-cols-2 md:grid-cols-3"}`}>
        {VITAL_FIELDS.map((f) => (
          <label key={f.key as string} className="block">
            <span className="mb-1 block text-[11px] opacity-60">{f.label}</span>
            <input
              type="number"
              inputMode="decimal"
              step={f.step ?? "1"}
              className={input}
              style={{ borderColor: ui.border }}
              placeholder={f.placeholder}
              value={form[f.key as string] ?? ""}
              onChange={(e) => setForm((s) => ({ ...s, [f.key as string]: e.target.value }))}
            />
          </label>
        ))}
      </div>
      <TextField
        label="Triage notes"
        value={notes}
        onChange={setNotes}
        multiline={!compact}
        rows={2}
        placeholder="e.g., Looks unwell, febrile, tolerating orally."
      />
      <div className="flex justify-end">
        <ActionButton icon={<HeartPulse size={14} />} loading={busy} onClick={save}>
          Save vitals
        </ActionButton>
      </div>
    </div>
  );
}
