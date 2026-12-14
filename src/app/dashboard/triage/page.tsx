"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, ChevronRight, HeartPulse, Loader2, Sparkles, Stethoscope } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useToast } from "@/contexts/toast-context";
import { useTheme } from "@/contexts/theme-context";
import { fetchVisits, setVisitStatus, type Visit } from "@/api/slices/visitsSlice";
import { runAiRiskScoring } from "@/api/slices/aiSlice";
import { addPatientVital } from "@/api/slices/patientsSlice";
import AiUpgradeNotice from "@/components/ai/AiUpgradeNotice";

/* Triage / Nurse Vitals — the step between check-in and the doctor.
   Record vitals, get an instant red-flag + AI risk check, then send to the doctor. */

type VField = { key: string; label: string; unit: string; placeholder?: string };
const FIELDS: VField[] = [
  { placeholder: "e.g., 36.8", key: "temperatureC", label: "Temp", unit: "°C" },
  { placeholder: "e.g., 78", key: "pulse", label: "Pulse", unit: "bpm" },
  { placeholder: "e.g., 16", key: "respiratoryRate", label: "Resp. rate", unit: "/min" },
  { placeholder: "e.g., 120", key: "bpSystolic", label: "BP systolic", unit: "mmHg" },
  { placeholder: "e.g., 80", key: "bpDiastolic", label: "BP diastolic", unit: "mmHg" },
  { placeholder: "e.g., 98", key: "spo2", label: "SpO₂", unit: "%" },
  { placeholder: "e.g., 68.5", key: "weightKg", label: "Weight", unit: "kg" },
  { placeholder: "e.g., 165", key: "heightCm", label: "Height", unit: "cm" },
  { placeholder: "e.g., 5.6", key: "bloodGlucose", label: "Blood glucose", unit: "mmol/L" },
  { placeholder: "e.g., 3", key: "painScore", label: "Pain", unit: "/10" },
];

// Instant, offline red-flag check (no AI needed) — plain thresholds nurses know.
function localFlags(v: Record<string, number>): string[] {
  const f: string[] = [];
  if (v.spo2 != null && v.spo2 < 92) f.push(`Low SpO₂ (${v.spo2}%)`);
  if (v.respiratoryRate != null && (v.respiratoryRate >= 25 || v.respiratoryRate <= 8)) f.push(`Abnormal respiratory rate (${v.respiratoryRate}/min)`);
  if (v.temperatureC != null && (v.temperatureC >= 39 || v.temperatureC <= 35)) f.push(`Abnormal temperature (${v.temperatureC}°C)`);
  if (v.bpSystolic != null && (v.bpSystolic >= 180 || v.bpSystolic <= 90)) f.push(`Abnormal systolic BP (${v.bpSystolic})`);
  if (v.pulse != null && (v.pulse >= 130 || v.pulse <= 40)) f.push(`Abnormal pulse (${v.pulse} bpm)`);
  return f;
}

const RISK_BADGE: Record<string, string> = {
  low: "bg-green-100 text-green-700 border-green-300",
  moderate: "bg-yellow-100 text-yellow-800 border-yellow-300",
  high: "bg-orange-100 text-orange-700 border-orange-300",
  critical: "bg-red-100 text-red-700 border-red-300",
};

export default function TriagePage() {
  const dispatch = useAppDispatch();
  const { facilityId } = useFacilityId();
  const { showToast } = useToast();
  const { theme, primaryColor } = useTheme();
  const isDark = theme === "dark";

  const visits = useAppSelector((s) => s.visits.visits);
  const risk = useAppSelector((s) => s.ai.risk);

  const [active, setActive] = useState<Visit | null>(null);
  const [vitals, setVitals] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const waiting = useMemo(() => visits.filter((v) => v.status === "checked_in" || v.status === "waiting_triage"), [visits]);

  useEffect(() => {
    if (facilityId) dispatch(fetchVisits({ facilityId, status: "checked_in,waiting_triage", open: true }));
  }, [facilityId, dispatch]);

  function select(v: Visit) {
    setActive(v);
    setVitals({});
    setNotes("");
  }

  const numeric = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [k, val] of Object.entries(vitals)) if (val !== "" && !Number.isNaN(Number(val))) out[k] = Number(val);
    return out;
  }, [vitals]);

  const flags = useMemo(() => localFlags(numeric), [numeric]);

  function checkRisk() {
    if (!facilityId || !active) return;
    if (Object.keys(numeric).length === 0) return showToast("Enter some vitals first", "error");
    dispatch(
      runAiRiskScoring({
        facilityId,
        payload: {
          patientId: active.patient,
          vitals: {
            temperatureC: numeric.temperatureC,
            pulse: numeric.pulse,
            respiratoryRate: numeric.respiratoryRate,
            bpSystolic: numeric.bpSystolic,
            bpDiastolic: numeric.bpDiastolic,
            spo2: numeric.spo2,
            bloodGlucose: numeric.bloodGlucose,
          },
          includeAi: true,
        },
      }),
    );
  }

  async function saveAndSend(send: boolean) {
    if (!facilityId || !active) return;
    if (Object.keys(numeric).length === 0) return showToast("Enter some vitals first", "error");
    setSaving(true);
    try {
      // Record vitals linked to this visit (patient vitals API maps keys; visitId ties it to the spine).
      const payload: Record<string, number | string> = { ...numeric, visitId: active._id };
      if (notes.trim()) payload.notes = notes.trim();
      await dispatch(addPatientVital({ facilityId, patientId: active.patient, payload })).unwrap();
      if (send) {
        await dispatch(setVisitStatus({ facilityId, visitId: active._id, status: "waiting_doctor" }));
        showToast("Vitals saved — patient sent to the doctor", "success");
        setActive(null);
      } else {
        showToast("Vitals saved", "success");
      }
    } catch (e: any) {
      showToast(typeof e === "string" ? e : "Could not save vitals", "error");
    } finally {
      setSaving(false);
    }
  }

  const card = isDark ? "bg-neutral-900 border-neutral-800" : "bg-white border-neutral-200";
  const input = `w-full rounded-lg border px-3 py-2 text-sm outline-none ${isDark ? "bg-neutral-800 border-neutral-700 text-white" : "bg-white border-neutral-300"}`;
  const scores = risk.data?.scores;

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-6">
      <h1 className="mb-1 text-xl font-semibold">Triage &amp; Vitals</h1>
      <p className="mb-5 text-sm text-neutral-500">Record a patient&apos;s vitals, check for red flags, then send them to the doctor.</p>

      <AiUpgradeNotice className="mb-5" />

      {/* waiting for triage */}
      <div className="mb-5 flex flex-wrap gap-2">
        {waiting.length === 0 ? (
          <span className="text-sm text-neutral-400">No patients waiting for triage.</span>
        ) : (
          waiting.map((v) => (
            <button
              key={v._id}
              onClick={() => select(v)}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${active?._id === v._id ? "text-white" : isDark ? "border-neutral-700" : "border-neutral-300"}`}
              style={active?._id === v._id ? { background: primaryColor, borderColor: primaryColor } : undefined}
            >
              <HeartPulse size={14} /> {v.chiefComplaint || "Patient"}
              {v.type === "emergency" && <span className="rounded bg-red-500 px-1 text-[10px] text-white">EMG</span>}
            </button>
          ))
        )}
      </div>

      {!active ? (
        <div className={`rounded-2xl border p-10 text-center text-sm text-neutral-400 ${card}`}>Select a patient to record vitals.</div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* vitals form */}
          <section className={`rounded-2xl border p-5 ${card}`}>
            <div className="mb-4 flex items-center gap-2 font-medium">
              <Activity size={18} style={{ color: primaryColor }} /> Record Vitals
            </div>
            <div className="grid grid-cols-2 gap-3">
              {FIELDS.map((f) => (
                <div key={f.key}>
                  <label className="mb-1 block text-xs text-neutral-500">{f.label} <span className="text-neutral-400">({f.unit})</span></label>
                  <input
                    type="number"
                    inputMode="decimal"
                    className={input}
                    placeholder={f.placeholder}
                    value={vitals[f.key] ?? ""}
                    onChange={(e) => setVitals((s) => ({ ...s, [f.key]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
            <textarea className={`mt-3 ${input}`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Triage notes, e.g., Looks unwell, febrile, tolerating orally." />

            <div className="mt-4 flex gap-2">
              <button onClick={() => saveAndSend(false)} disabled={saving} className="flex-1 rounded-xl border py-2.5 text-sm font-medium disabled:opacity-50" style={{ borderColor: primaryColor, color: primaryColor }}>
                {saving ? "Saving…" : "Save vitals"}
              </button>
              <button onClick={() => saveAndSend(true)} disabled={saving} className="flex flex-1 items-center justify-center gap-1 rounded-xl py-2.5 text-sm font-medium text-white disabled:opacity-50" style={{ background: primaryColor }}>
                <Stethoscope size={15} /> Send to doctor <ChevronRight size={14} />
              </button>
            </div>
          </section>

          {/* red flags + AI risk */}
          <section className={`rounded-2xl border p-5 ${card}`}>
            <div className="mb-4 flex items-center justify-between">
              <span className="flex items-center gap-2 font-medium"><AlertTriangle size={18} style={{ color: primaryColor }} /> Red-flag Check</span>
              <button onClick={checkRisk} disabled={risk.loading} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-white" style={{ background: primaryColor }}>
                {risk.loading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />} AI risk score
              </button>
            </div>

            {/* instant local flags */}
            {flags.length > 0 ? (
              <div className="mb-3 space-y-1.5">
                {flags.map((f, i) => (
                  <div key={i} className="flex items-center gap-1.5 rounded-lg bg-red-50 p-2 text-sm text-red-700">
                    <AlertTriangle size={14} /> {f}
                  </div>
                ))}
              </div>
            ) : Object.keys(numeric).length > 0 ? (
              <div className="mb-3 rounded-lg bg-green-50 p-2 text-sm text-green-700">No obvious red flags in the entered vitals.</div>
            ) : (
              <p className="mb-3 text-sm text-neutral-400">Enter vitals to see instant red-flag checks.</p>
            )}

            {/* AI risk result */}
            {scores && (
              <div className="rounded-xl border border-dashed p-3 text-sm">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="text-neutral-500">Overall risk:</span>
                  <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold capitalize ${RISK_BADGE[scores.overall.level] ?? ""}`}>{scores.overall.level}</span>
                  {scores.news2 && <span className="text-xs text-neutral-500">NEWS2: <b>{scores.news2.score}</b> ({scores.news2.band.replace("_", "–")})</span>}
                  {scores.qsofa && <span className="text-xs text-neutral-500">qSOFA: <b>{scores.qsofa.score}</b></span>}
                </div>
                {risk.data?.ai?.suggestedActions?.length ? (
                  <ul className="space-y-1">
                    {risk.data.ai.suggestedActions.slice(0, 4).map((a, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className={`mt-0.5 rounded px-1 text-[10px] font-medium ${a.priority === "immediate" ? "bg-red-500 text-white" : a.priority === "soon" ? "bg-yellow-400 text-black" : "bg-neutral-300 text-black"}`}>{a.priority}</span>
                        <span className="text-neutral-600">{a.action}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {risk.data?.ai?.narrative && <p className="mt-2 text-xs text-neutral-500">{risk.data.ai.narrative}</p>}
                {risk.data?.disclaimer && <p className="mt-2 text-[11px] italic text-neutral-400">{risk.data.disclaimer}</p>}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
