"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/access/guarded-link";
import {
  Stethoscope,
  RefreshCw,
  Clock,
  UserCheck,
  ChevronRight,
  ArrowLeft,
  CreditCard,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { fetchUnassignedQueue, fetchMyQueue, assignConsultationToDoctor } from "@/api/slices";
import { useTheme } from "@/contexts/theme-context";
import { PRIMARY_COLOR, getUI } from "@/constants/colors";
import { useFacilityId } from "@/hooks/useFacilityId";
import { formatRecordedDate } from "@/utils/dateUtils";
import { Can } from "@/components/access/can";

/**
 * Doctor queue: consultations that are paid/credited and confirmed, split into "Unassigned"
 * (anyone can pick up) and "My queue" (assigned to, or being attended by, the signed-in doctor).
 * See PAY-CREDITS-QUEUES-REPORT.md for the backend endpoints this consumes.
 */
export default function ConsultationQueuePage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { theme, colors } = useTheme();
  const isDark = theme === "dark";
  const border = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
  const ui = getUI(isDark, colors, border);

  const { facilityId } = useFacilityId();
  const { queueUnassigned, queueMine, queueLoading, saving } = useAppSelector((s) => s.patients);

  const [tab, setTab] = useState<"unassigned" | "mine">("unassigned");

  const load = () => {
    if (!facilityId) return;
    if (tab === "unassigned") dispatch(fetchUnassignedQueue({ facilityId }));
    else dispatch(fetchMyQueue({ facilityId }));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, tab]);

  const rows = tab === "unassigned" ? queueUnassigned : queueMine;

  const handleAssign = async (patientId: string, consultationId: string) => {
    if (!facilityId) return;
    await dispatch(assignConsultationToDoctor({ facilityId, patientId, consultationId }));
    load();
  };

  const handleAttend = (patientId: string, consultationId: string) => {
    router.push(`/dashboard/consultations/attend/${patientId}/${consultationId}`);
  };

  return (
    <div className="min-h-screen px-4 sm:px-6 py-6 space-y-5" style={{ backgroundColor: ui.page, color: ui.text }}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard/consultations"
            className="flex h-10 w-10 items-center justify-center rounded-xl border shrink-0 hover:opacity-80"
            style={{ backgroundColor: ui.card, borderColor: ui.border }}
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">Consultation Queue</h1>
            <p className="text-xs opacity-60">Paid and confirmed consultations, waiting for a doctor</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/consultations/start"
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold text-white hover:opacity-90"
            style={{ backgroundColor: PRIMARY_COLOR }}
          >
            New consultation
          </Link>
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold border hover:opacity-90"
            style={{ backgroundColor: ui.card, borderColor: ui.border }}
          >
            <RefreshCw size={14} className={queueLoading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      <div className="flex gap-2">
        {([
          { id: "unassigned", label: "Unassigned", count: queueUnassigned.length },
          { id: "mine", label: "My queue", count: queueMine.length },
        ] as const).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className="rounded-full px-4 py-2 text-xs font-bold transition"
            style={{
              backgroundColor: tab === t.id ? PRIMARY_COLOR : ui.card,
              color: tab === t.id ? "#fff" : ui.text,
              border: `1px solid ${ui.border}`,
            }}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {rows.length === 0 && !queueLoading && (
          <div className="rounded-3xl border p-10 text-center text-xs opacity-50" style={{ backgroundColor: ui.card, borderColor: ui.border }}>
            {tab === "unassigned" ? "No unassigned consultations right now." : "You have no consultations assigned to you."}
          </div>
        )}

        {rows.map((row) => {
          const c: any = row.consultation;
          const doctor = typeof c.assignedDoctor === "object" ? c.assignedDoctor : null;
          return (
            <div
              key={c._id}
              className="rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
              style={{ backgroundColor: ui.card, borderColor: ui.border }}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <Stethoscope size={14} style={{ color: PRIMARY_COLOR }} />
                  <span className="text-sm font-bold truncate">{row.patientName}</span>
                  <span className="text-[11px] opacity-50">MRN {row.patientMrn}</span>
                </div>
                <p className="text-xs opacity-70 truncate">{c.title || "Pending consultation"}</p>
                <p className="text-[11px] opacity-50 flex items-center gap-1">
                  <Clock size={11} /> {formatRecordedDate(c.consultedAt)}
                  {doctor && (
                    <span className="ml-2 inline-flex items-center gap-1">
                      <UserCheck size={11} /> Dr. {doctor.firstName} {doctor.lastName}
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {tab === "unassigned" ? (
                  <Can path="/dashboard/consultations/queue">
                    <button
                      disabled={saving}
                      onClick={() => handleAssign(row.patientId, c._id)}
                      className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                      style={{ backgroundColor: PRIMARY_COLOR }}
                    >
                      Assign to me <ChevronRight size={14} />
                    </button>
                  </Can>
                ) : (
                  <Can path="/dashboard/consultations/queue">
                    <button
                      onClick={() => handleAttend(row.patientId, c._id)}
                      className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white hover:opacity-90"
                      style={{ backgroundColor: PRIMARY_COLOR }}
                    >
                      {c.queueStatus === "attending" ? "Continue" : "Start attending"} <ChevronRight size={14} />
                    </button>
                  </Can>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border p-4 flex items-center gap-2 text-xs opacity-60" style={{ backgroundColor: ui.inner, borderColor: ui.border }}>
        <CreditCard size={14} /> A consultation only appears here once its payment is cleared (fresh payment or a reused credit).
      </div>
    </div>
  );
}
