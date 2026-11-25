"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "@/components/access/guarded-link";
import {
  ArrowLeft,
  RefreshCw,
  HeartPulse,
  FlaskConical,
  ScanLine,
  Stethoscope,
  AlertTriangle,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { fetchAttendingView, startAttendingConsultation } from "@/api/slices";
import { useTheme } from "@/contexts/theme-context";
import { PRIMARY_COLOR, getUI } from "@/constants/colors";
import { useFacilityId } from "@/hooks/useFacilityId";
import { formatRecordedDate } from "@/utils/dateUtils";
import { Can } from "@/components/access/can";

/**
 * The attending view: everything a doctor needs once they've started attending a consultation —
 * the submitted consultation, the patient's recent vitals, lab results and radiology reports.
 * Existing consultation actions (tests/diagnoses/prescriptions) are unchanged — they're reached
 * from the "Edit consultation" link below, which goes to the existing consultation detail page.
 */
export default function AttendConsultationPage() {
  const router = useRouter();
  const params = useParams<{ patientId: string; consultationId: string }>();
  const dispatch = useAppDispatch();
  const { theme, colors } = useTheme();
  const isDark = theme === "dark";
  const border = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
  const ui = getUI(isDark, colors, border);
  const { facilityId } = useFacilityId();

  const { attendingView, attendingViewLoading, error } = useAppSelector((s) => s.patients);

  const load = () => {
    if (!facilityId) return;
    dispatch(fetchAttendingView({ facilityId, patientId: params.patientId, consultationId: params.consultationId }));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, params.patientId, params.consultationId]);

  const handleStartAttending = async () => {
    if (!facilityId) return;
    const res: any = await dispatch(
      startAttendingConsultation({ facilityId, patientId: params.patientId, consultationId: params.consultationId }),
    );
    if (!res.error) load();
  };

  const view = attendingView;
  const c: any = view?.consultation;

  return (
    <div className="min-h-screen px-4 sm:px-6 py-6 space-y-5" style={{ backgroundColor: ui.page, color: ui.text }}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard/consultations/queue"
            className="flex h-10 w-10 items-center justify-center rounded-xl border shrink-0 hover:opacity-80"
            style={{ backgroundColor: ui.card, borderColor: ui.border }}
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">
              {view ? `${view.patient.firstName} ${view.patient.lastName}` : "Attending"}
            </h1>
            <p className="text-xs opacity-60">MRN {view?.patient.mrn || "—"}</p>
          </div>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold border hover:opacity-90"
          style={{ backgroundColor: ui.card, borderColor: ui.border }}
        >
          <RefreshCw size={14} className={attendingViewLoading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {error && (
        <div
          className="rounded-2xl border p-4 text-xs flex items-center gap-2"
          style={{ backgroundColor: "rgba(239,68,68,0.08)", borderColor: "rgba(239,68,68,0.3)", color: "#dc2626" }}
        >
          <AlertTriangle size={14} /> {error}
        </div>
      )}

      {c && (
        <>
          <div className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: ui.card, borderColor: ui.border }}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Stethoscope size={16} style={{ color: PRIMARY_COLOR }} />
                <h3 className="text-sm font-bold">{c.title || "Pending consultation"}</h3>
              </div>
              <span
                className="rounded-full px-3 py-1 text-[10px] font-bold uppercase border"
                style={{ backgroundColor: ui.inner, borderColor: ui.border }}
              >
                {c.queueStatus}
              </span>
            </div>
            <p className="text-xs opacity-70">{c.complaint}</p>
            {c.queueStatus !== "attending" ? (
              <Can path="/dashboard/consultations/queue">
                <button
                  onClick={handleStartAttending}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold text-white hover:opacity-90"
                  style={{ backgroundColor: PRIMARY_COLOR }}
                >
                  Start attending
                </button>
              </Can>
            ) : (
              <Can path="/dashboard/consultations/queue">
                <Link
                  href={`/dashboard/patients/${view!.patient._id}`}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold text-white hover:opacity-90"
                  style={{ backgroundColor: PRIMARY_COLOR }}
                >
                  Edit consultation (tests / diagnosis / prescriptions)
                </Link>
              </Can>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: ui.card, borderColor: ui.border }}>
              <div className="flex items-center gap-2 text-xs font-semibold opacity-70">
                <HeartPulse size={14} /> Recent vitals
              </div>
              {(view!.patient.vitals || []).length === 0 && <p className="text-[11px] opacity-50">No vitals recorded.</p>}
              {(view!.patient.vitals || []).slice(0, 5).map((v: any, i: number) => (
                <div key={v._id || i} className="rounded-xl p-2.5 text-[11px]" style={{ backgroundColor: ui.inner }}>
                  <p className="opacity-50">{formatRecordedDate(v.recordedAt)}</p>
                  <p>
                    T {v.temperatureC ?? "—"}°C · BP {v.bpSystolic ?? "—"}/{v.bpDiastolic ?? "—"} · SpO2 {v.spo2 ?? "—"}%
                  </p>
                </div>
              ))}
            </section>

            <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: ui.card, borderColor: ui.border }}>
              <div className="flex items-center gap-2 text-xs font-semibold opacity-70">
                <FlaskConical size={14} /> Lab results
              </div>
              {(view!.labResults || []).length === 0 && <p className="text-[11px] opacity-50">No lab requests.</p>}
              {(view!.labResults || []).slice(0, 5).map((r: any) => (
                <div key={r._id} className="rounded-xl p-2.5 text-[11px] space-y-0.5" style={{ backgroundColor: ui.inner }}>
                  <p className="font-semibold">{r.tests?.[0]?.name}</p>
                  <p className="opacity-60">
                    {r.tests?.[0]?.resultValue ? `${r.tests[0].resultValue} ${r.tests[0].resultUnit || ""}` : r.status}
                  </p>
                </div>
              ))}
            </section>

            <section className="rounded-2xl border p-4 space-y-2" style={{ backgroundColor: ui.card, borderColor: ui.border }}>
              <div className="flex items-center gap-2 text-xs font-semibold opacity-70">
                <ScanLine size={14} /> Radiology reports
              </div>
              {(view!.radiologyReports || []).length === 0 && <p className="text-[11px] opacity-50">No radiology reports.</p>}
              {(view!.radiologyReports || []).slice(0, 5).map((r: any) => (
                <div key={r._id} className="rounded-xl p-2.5 text-[11px] space-y-0.5" style={{ backgroundColor: ui.inner }}>
                  <p className="font-semibold">{r.accessionNumber}</p>
                  <p className="opacity-60 line-clamp-2">{r.impression || r.findings || "—"}</p>
                </div>
              ))}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
