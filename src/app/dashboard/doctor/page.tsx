"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, AlertTriangle, Clock, HeartPulse, Loader2, Search, Stethoscope, UserPlus, Users } from "lucide-react";
import { useAppSelector } from "@/api/hooks";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useTheme } from "@/contexts/theme-context";
import { LOCATION_LABEL, type BoardScope, type BoardVisit } from "@/api/slices/visitsSlice";
import { ActionButton, UserAvatar } from "@/components/ui/items";
import {
  AssignDoctorModal,
  PriorityBadge,
  StatusBadge,
  VitalsStrip,
  ageFrom,
  fullName,
  hasVitals,
  QUEUE_STATE_KEY,
  useBoard,
  waitTime,
} from "@/components/clinical/shared";
import AiUpgradeNotice from "@/components/ai/AiUpgradeNotice";

/**
 * Doctor's Workspace Queue — the single entry point for consultations.
 * Front Desk check-in → Triage vitals → here. Tabs: My Queue · Unassigned · All · Completed today.
 * Queue state (tab, search, scroll) survives the round trip to the patient workspace.
 */

const TABS: { key: BoardScope; label: string }[] = [
  { key: "mine", label: "My Queue" },
  { key: "pool", label: "Unassigned / Pool" },
  { key: "all", label: "All Facility Patients" },
  { key: "completed", label: "Completed Today" },
];

type QueueState = { tab: BoardScope; q: string; scrollY: number };

function readState(): QueueState {
  if (typeof window === "undefined") return { tab: "mine", q: "", scrollY: 0 };
  try {
    return { tab: "mine", q: "", scrollY: 0, ...JSON.parse(sessionStorage.getItem(QUEUE_STATE_KEY) || "{}") };
  } catch {
    return { tab: "mine", q: "", scrollY: 0 };
  }
}

export default function DoctorQueuePage() {
  const router = useRouter();
  const { facilityId } = useFacilityId();
  const { colors, primaryColor } = useTheme();
  const me = useAppSelector((s) => s.auth.user) as any;

  // Start from server-safe defaults; restore the saved queue context after mount (avoids hydration mismatch).
  const initial = useRef<QueueState>({ tab: "mine", q: "", scrollY: 0 });
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<BoardScope>("mine");
  const [q, setQ] = useState("");
  const [assigning, setAssigning] = useState<BoardVisit | null>(null);
  const restored = useRef(false);

  useEffect(() => {
    initial.current = readState();
    setTab(initial.current.tab);
    setQ(initial.current.q);
    setHydrated(true);
  }, []);

  const { items, loading, reload } = useBoard(hydrated ? facilityId : undefined, tab);

  // persist queue context so "← Back to Queue" lands exactly here
  useEffect(() => {
    if (!hydrated) return;
    const save = () =>
      sessionStorage.setItem(QUEUE_STATE_KEY, JSON.stringify({ tab, q, scrollY: window.scrollY } satisfies QueueState));
    save();
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [tab, q, hydrated]);

  // restore scroll once the list has rendered
  useLayoutEffect(() => {
    if (hydrated && !restored.current && !loading) {
      restored.current = true;
      window.scrollTo(0, initial.current.scrollY || 0);
    }
  }, [loading, hydrated]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return items;
    return items.filter((v) =>
      [fullName(v.patient), v.patient?.mrn, v.chiefComplaint].some((x) => x?.toLowerCase().includes(term)),
    );
  }, [items, q]);

  const open = (v: BoardVisit) => router.push(`/dashboard/doctor/${v._id}`);
  const card = { background: colors.shadeBg, borderColor: colors.border };
  const meId = me?._id ?? me?.id;

  // At-a-glance numbers for the current tab
  const stats = useMemo(() => {
    const waiting = items.filter((v) => ["checked_in", "waiting_triage", "waiting_doctor"].includes(v.status)).length;
    const withDoc = items.filter((v) => v.status === "with_doctor").length;
    const urgent = items.filter((v) => v.priority !== "routine").length;
    const noVitals = items.filter((v) => !hasVitals(v.vitals) && v.priority !== "emergency").length;
    return [
      { label: "Waiting", value: waiting, icon: <Clock size={16} />, tone: primaryColor },
      { label: "With doctor", value: withDoc, icon: <Stethoscope size={16} />, tone: "#2563eb" },
      { label: "Urgent / emergency", value: urgent, icon: <AlertTriangle size={16} />, tone: "#dc2626" },
      { label: "Need vitals", value: noVitals, icon: <HeartPulse size={16} />, tone: "#d97706" },
    ];
  }, [items, primaryColor]);

  const stripe = (v: BoardVisit) => (v.priority === "emergency" ? "#dc2626" : v.priority === "urgent" ? "#d97706" : primaryColor);

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4 md:p-6">
      {/* header */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white" style={{ background: primaryColor }}>
              <Activity size={18} />
            </span>
            <h1 className="text-lg font-semibold sm:text-xl">Doctor&apos;s Workspace</h1>
          </div>
          <p className="mt-1 text-sm opacity-60">Patients arrive here from Front Desk once their vitals are taken. Most urgent first.</p>
        </div>
        <label className="relative w-full sm:max-w-xs">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, MRN or complaint..."
            className="w-full rounded-full border bg-transparent py-2.5 pl-9 pr-3 text-sm outline-none"
            style={{ borderColor: colors.border }}
          />
        </label>
      </div>

      {/* stats */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {stats.map((st) => (
          <div key={st.label} className="flex items-center gap-3 rounded-2xl border p-3 sm:p-4" style={card}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: `${st.tone}1f`, color: st.tone }}>
              {st.icon}
            </span>
            <div className="min-w-0">
              <div className="text-xl font-bold leading-none">{loading ? "–" : st.value}</div>
              <div className="mt-1 truncate text-xs opacity-60">{st.label}</div>
            </div>
          </div>
        ))}
      </div>

      <AiUpgradeNotice className="mb-4" />

      {/* tabs — scroll sideways on small screens */}
      <div className="-mx-3 mb-4 overflow-x-auto px-3 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className="whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition"
              style={tab === t.key ? { background: primaryColor, borderColor: primaryColor, color: "#fff" } : { borderColor: colors.border }}
            >
              {t.label}
              {tab === t.key && !loading ? <span className="ml-1.5 rounded-full bg-white/25 px-1.5 text-xs">{rows.length}</span> : null}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center rounded-2xl border py-14" style={card}>
          <Loader2 className="animate-spin opacity-50" />
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border py-14 text-center text-sm opacity-70" style={card}>
          <Users size={22} />
          {tab === "mine" ? "No patients assigned to you yet — check the Unassigned pool." : "Nobody here right now."}
        </div>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((v) => {
            const mine = v.assignedDoctors.some((d) => d._id === meId);
            const ready = hasVitals(v.vitals) || v.priority === "emergency";
            return (
              <li
                key={v._id}
                className="overflow-hidden rounded-2xl border transition hover:shadow-md"
                style={{ ...card, borderLeftWidth: 4, borderLeftStyle: "solid", borderLeftColor: stripe(v) }}
              >
                <div className="grid gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1.1fr)_auto] lg:items-center">
                  {/* patient */}
                  <button onClick={() => open(v)} className="flex min-w-0 items-center gap-3 text-left">
                    <UserAvatar user={v.patient} size="md" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-semibold">{fullName(v.patient)}</span>
                        <PriorityBadge priority={v.priority} />
                      </div>
                      <div className="truncate text-xs opacity-60">
                        {v.patient?.mrn} · {ageFrom(v.patient?.dateOfBirth)} · {v.patient?.gender ?? "—"}
                      </div>
                      <div className="mt-0.5 line-clamp-1 text-xs opacity-80">{v.chiefComplaint || "No complaint recorded"}</div>
                    </div>
                  </button>

                  {/* vitals + status */}
                  <div className="min-w-0 space-y-1.5">
                    <VitalsStrip vitals={v.vitals} compact />
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={v.status} />
                      {v.location !== "opd" && <span className="text-[11px] opacity-60">{LOCATION_LABEL[v.location]}</span>}
                    </div>
                  </div>

                  {/* wait + doctors */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs lg:block lg:space-y-1">
                    <div className="flex items-center gap-1 opacity-70">
                      <Clock size={12} /> {tab === "completed" ? "Seen today" : `Waiting ${waitTime(v.checkedInAt)}`}
                    </div>
                    <div className="flex min-w-0 items-center gap-1.5">
                      {v.assignedDoctors.length === 0 ? (
                        <span className="font-medium text-amber-600">Unassigned</span>
                      ) : (
                        <>
                          <div className="flex -space-x-1.5">
                            {v.assignedDoctors.slice(0, 3).map((d) => (
                              <UserAvatar key={d._id} user={d} />
                            ))}
                          </div>
                          <span className="truncate opacity-70">
                            {v.assignedDoctors.map((d) => `Dr ${d.lastName ?? d.firstName ?? ""}`).join(", ")}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* actions */}
                  <div className="flex gap-2 lg:justify-end">
                    {tab !== "completed" && (
                      <ActionButton size="sm" variant="secondary" icon={<UserPlus size={12} />} onClick={() => setAssigning(v)}>
                        {v.assignedDoctors.length ? "Reassign" : "Assign"}
                      </ActionButton>
                    )}
                    <ActionButton size="sm" icon={ready ? <Stethoscope size={12} /> : <HeartPulse size={12} />} onClick={() => open(v)}>
                      {tab === "completed" ? "View" : !ready ? "Take vitals" : mine ? "Attend" : "View patient"}
                    </ActionButton>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {facilityId && (
        <AssignDoctorModal open={!!assigning} onClose={() => setAssigning(null)} facilityId={facilityId} visit={assigning} onDone={reload} />
      )}
    </div>
  );
}
