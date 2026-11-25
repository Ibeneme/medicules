"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/access/guarded-link";
import { ArrowLeft, RefreshCw, FlaskConical, Droplet, Beaker } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { fetchLabQueue } from "@/api/slices";
import { useTheme } from "@/contexts/theme-context";
import { PRIMARY_COLOR, getUI } from "@/constants/colors";
import { useFacilityId } from "@/hooks/useFacilityId";
import { formatRecordedDate } from "@/utils/dateUtils";

/**
 * Laboratory Queue: pending collections (lab staff still need to collect a sample) and samples
 * already collected, awaiting processing/results. Priority (stat > urgent > routine), then oldest
 * first — see labService.listQueue on the backend.
 */
export default function LabQueuePage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { theme, colors } = useTheme();
  const isDark = theme === "dark";
  const border = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
  const ui = getUI(isDark, colors, border);
  const { facilityId } = useFacilityId();

  const { queue, queueLoading } = useAppSelector((s) => s.labs);
  const [tab, setTab] = useState<"collection" | "processing">("collection");

  const load = () => facilityId && dispatch(fetchLabQueue({ facilityId }));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId]);

  const rows = tab === "collection" ? queue.pendingCollection : queue.awaitingProcessing;

  const priorityColor = (p: string) =>
    p === "stat" ? "#dc2626" : p === "urgent" ? "#d97706" : "#64748b";

  return (
    <div className="min-h-screen px-4 sm:px-6 py-6 space-y-5" style={{ backgroundColor: ui.page, color: ui.text }}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard/labs/requests"
            className="flex h-10 w-10 items-center justify-center rounded-xl border shrink-0 hover:opacity-80"
            style={{ backgroundColor: ui.card, borderColor: ui.border }}
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">Laboratory Queue</h1>
            <p className="text-xs opacity-60">Pending collections and samples awaiting processing</p>
          </div>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold border hover:opacity-90"
          style={{ backgroundColor: ui.card, borderColor: ui.border }}
        >
          <RefreshCw size={14} className={queueLoading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      <div className="flex gap-2">
        {([
          { id: "collection", label: "Pending collection", icon: Droplet, count: queue.pendingCollection.length },
          { id: "processing", label: "Awaiting processing", icon: Beaker, count: queue.awaitingProcessing.length },
        ] as const).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition"
            style={{
              backgroundColor: tab === t.id ? PRIMARY_COLOR : ui.card,
              color: tab === t.id ? "#fff" : ui.text,
              border: `1px solid ${ui.border}`,
            }}
          >
            <t.icon size={13} /> {t.label} ({t.count})
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {rows.length === 0 && !queueLoading && (
          <div className="rounded-3xl border p-10 text-center text-xs opacity-50" style={{ backgroundColor: ui.card, borderColor: ui.border }}>
            Nothing in this part of the queue right now.
          </div>
        )}
        {rows.map((req: any) => {
          const patient = typeof req.patient === "object" ? req.patient : null;
          return (
            <div
              key={req._id}
              onClick={() => router.push(`/dashboard/labs/requests/${req._id}`)}
              className="rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 cursor-pointer hover:opacity-90"
              style={{ backgroundColor: ui.card, borderColor: ui.border }}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <FlaskConical size={14} style={{ color: PRIMARY_COLOR }} />
                  <span className="text-sm font-bold truncate">
                    {patient ? `${patient.firstName || ""} ${patient.lastName || ""}`.trim() : "Patient"}
                  </span>
                  <span className="text-[11px] opacity-50">MRN {patient?.mrn || "N/A"}</span>
                </div>
                <p className="text-xs opacity-70">{req.tests?.[0]?.name} ({req.tests?.[0]?.code})</p>
                <p className="text-[11px] opacity-50">Ordered {formatRecordedDate(req.orderedAt)} · {req.specimenCode}</p>
              </div>
              <span
                className="rounded-full px-3 py-1 text-[10px] font-bold uppercase border"
                style={{ color: priorityColor(req.priority), borderColor: ui.border, backgroundColor: ui.inner }}
              >
                {req.priority}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
