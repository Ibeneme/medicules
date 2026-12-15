"use client";

import api from "@/api/services";
import { Select } from "@/components/ui/pickers";
import { useCompanyFeatures } from "@/hooks/useCompanyFeatures";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { HeartPulse, Loader2, Search, Stethoscope, UserPlus, X, XCircle } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useToast } from "@/contexts/toast-context";
import { useTheme } from "@/contexts/theme-context";
import type { Patient } from "@/api/types";
import {
  assignDoctors,
  checkInPatient,
  closeVisit,
  setVisitStatus,
  type BoardVisit,
  type QueuePriority,
  type VisitType,
} from "@/api/slices/visitsSlice";
import {
  ActionButton,
  ConfirmModal,
  CustomDropdown,
  CustomSearchableMultiStaffDropdown,
  TextField,
  useUi,
  type ConfirmState,
  UserAvatar,
} from "@/components/ui/items";
import {
  AssignDoctorModal,
  PriorityBadge,
  StatusBadge,
  VitalsStrip,
  fullName,
  hasVitals,
  useBoard,
  useStaff,
  waitTime,
} from "@/components/clinical/shared";

/* Front Desk — check in → (triage vitals) → Doctor's Workspace queue. One connected flow. */

const VISIT_TYPES = [
  { value: "outpatient", label: "Outpatient" },
  { value: "emergency", label: "Emergency" },
  { value: "antenatal", label: "Antenatal" },
  { value: "follow_up", label: "Follow-up" },
  { value: "walk_in", label: "Walk-in" },
];
const PRIORITIES = [
  { value: "routine", label: "Routine" },
  { value: "urgent", label: "Urgent" },
  { value: "emergency", label: "Emergency" },
];

export default function FrontDeskPage() {
  const dispatch = useAppDispatch();
  const { facilityId, departments } = useFacilityId();
  const { showToast } = useToast();
  const { colors, primaryColor } = useTheme();
  const ui = useUi();
  const staff = useStaff(facilityId);

  const checkingIn = useAppSelector((s) => s.visits.checkingIn);
  const { items: board, loading, reload } = useBoard(facilityId, "all");

  const [search, setSearch] = useState("");
  const [cachedPatients, setCachedPatients] = useState<Patient[]>([]);
  const [remotePatients, setRemotePatients] = useState<Patient[]>([]);
  const [searchingPatients, setSearchingPatients] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [type, setType] = useState<VisitType>("outpatient");
  const [priority, setPriority] = useState<QueuePriority>("routine");
  const [payer, setPayer] = useState<"cash" | "hmo">("cash");
  const hmoOn = !!useCompanyFeatures().features?.hmo;
  useEffect(() => {
    if (!hmoOn) setPayer("cash"); // HMO switched off → cash only
  }, [hmoOn]);
  const [hmoName, setHmoName] = useState("");
  const [paCode, setPaCode] = useState("");
  const [covers, setCovers] = useState<any[]>([]);
  const [coverId, setCoverId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [complaint, setComplaint] = useState("");
  const [doctorIds, setDoctorIds] = useState<string[]>([]);

  const [assigning, setAssigning] = useState<BoardVisit | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null as any);
  const [confirmVisit, setConfirmVisit] = useState<BoardVisit | null>(null);
  const [busy, setBusy] = useState(false);

  // Load an initial page of patients for instant client-side search
  useEffect(() => {
    if (!facilityId) {
      setCachedPatients([]);
      setRemotePatients([]);
      return;
    }
    let cancelled = false;
    setSearchingPatients(true);
    api
      .get(`/companies/${facilityId}/patients`, { params: { limit: 100 } })
      .then((r) => {
        if (!cancelled) {
          const rows: Patient[] = r.data?.data ?? [];
          setCachedPatients(rows);
          setRemotePatients(rows);
        }
      })
      .catch(() => {
        if (!cancelled) setCachedPatients([]);
      })
      .finally(() => {
        if (!cancelled) setSearchingPatients(false);
      });
    return () => {
      cancelled = true;
    };
  }, [facilityId]);

  // Debounced server-side search for large patient directories (>100 patients)
  useEffect(() => {
    if (!facilityId) return;
    const term = search.trim();
    if (!term) {
      setRemotePatients(cachedPatients);
      setSearchingPatients(false);
      return;
    }
    let cancelled = false;
    setSearchingPatients(true);
    const timer = setTimeout(() => {
      api
        .get(`/companies/${facilityId}/patients`, { params: { search: term, limit: 50 } })
        .then((r) => {
          if (!cancelled) setRemotePatients(r.data?.data ?? []);
        })
        .catch(() => {
          if (!cancelled) setRemotePatients([]);
        })
        .finally(() => {
          if (!cancelled) setSearchingPatients(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [facilityId, search, cachedPatients]);

  // Combine server results + local cache and filter immediately by name, Patient Card No. (MRN), phone, or email
  const visiblePatients = useMemo(() => {
    const byId = new Map<string, Patient>();
    for (const p of remotePatients) if (p?._id) byId.set(p._id, p);
    for (const p of cachedPatients) if (p?._id && !byId.has(p._id)) byId.set(p._id, p);
    const merged = Array.from(byId.values());
    const term = search.trim().toLowerCase();
    if (!term) return merged.slice(0, 50);
    const tokens = term.split(/\s+/).filter(Boolean);
    return merged.filter((p) => {
      const haystack = [
        p.firstName,
        p.middleName,
        p.lastName,
        p.mrn,
        p.phone,
        p.email,
        p.nationalId,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [remotePatients, cachedPatients, search]);

  useEffect(() => {
    if (type === "emergency") setPriority("emergency");
  }, [type]);

  // registered HMO covers for the picked patient
  useEffect(() => {
    setCovers([]);
    setCoverId("");
    if (!facilityId || !patientId || payer !== "hmo") return;
    api
      .get(`/companies/${facilityId}/hmo/covers`, { params: { patientId } })
      .then((r) => {
        const list = r.data.data ?? [];
        setCovers(list);
        const usable = list.find((c: any) => c.usable);
        if (usable) setCoverId(usable._id);
      })
      .catch(() => {});
  }, [facilityId, patientId, payer]);
  const chosenCover = covers.find((c) => c._id === coverId);

  const selected = useMemo(
    () =>
      selectedPatient?._id === patientId
        ? selectedPatient
        : visiblePatients.find((p) => p._id === patientId) ?? cachedPatients.find((p) => p._id === patientId),
    [selectedPatient, visiblePatients, cachedPatients, patientId],
  );
  const deptOptions = [
    { value: "", label: "Auto (Consultation)" },
    ...((departments as any[]) ?? []).map((d) => ({ value: d._id, label: d.name })),
  ];

  async function submitCheckIn() {
    if (!facilityId || !patientId) return showToast("Pick a patient first", "error");
    const res = await dispatch(
      checkInPatient({
        facilityId,
        patientId,
        type,
        priority,
        payer,
        hmoName: payer === "hmo" ? chosenCover?.payer?.name ?? hmoName : undefined,
        coverId: payer === "hmo" && coverId ? coverId : undefined,
        paCode: payer === "hmo" ? paCode : undefined,
        departmentId: departmentId || undefined,
        chiefComplaint: complaint || undefined,
      }),
    );
    if (!checkInPatient.fulfilled.match(res)) return showToast((res.payload as string) || "Check-in failed", "error");
    const r = res.payload;
    if (doctorIds.length) await dispatch(assignDoctors({ facilityId, visitId: r.visit._id, doctorIds }));
    showToast(
      `Checked in — ticket ${r.ticket.ticketNumber}${r.invoice ? `, bill ₦${r.invoice.total.toLocaleString()}` : ""}`,
      "success",
    );
    setPatientId("");
    setSelectedPatient(null);
    setSearch("");
    setComplaint("");
    setPaCode("");
    setDoctorIds([]);
    void reload();
  }

  async function sendToTriage(v: BoardVisit) {
    if (!facilityId) return;
    const r = await dispatch(setVisitStatus({ facilityId, visitId: v._id, status: "waiting_triage" }));
    if (setVisitStatus.fulfilled.match(r)) showToast(`${fullName(v.patient)} sent to triage`, "success");
    else showToast(r.payload ?? "Could not update", "error");
  }

  function askCancel(v: BoardVisit) {
    setConfirmVisit(v);
    setConfirm({
      title: "Cancel this visit?",
      message: `${fullName(v.patient)} will leave the queue. Any unpaid consultation bill stays on their account.`,
      confirmLabel: "Cancel visit",
      tone: "danger",
    } as any);
  }

  async function doCancel() {
    if (!facilityId || !confirmVisit) return;
    setBusy(true);
    const r = await dispatch(closeVisit({ facilityId, visitId: confirmVisit._id, cancelled: true }));
    setBusy(false);
    setConfirm(null as any);
    if (closeVisit.fulfilled.match(r)) showToast("Visit cancelled", "success");
    else showToast(r.payload ?? "Could not cancel", "error");
  }

  const card = { background: colors.shadeBg, borderColor: colors.border };
  const input = "w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none";

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4 md:p-6">
      <h1 className="mb-1 text-xl font-semibold">Front Desk</h1>
      <p className="mb-5 text-sm opacity-60">Check in a patient. Triage takes vitals, then they appear in the Doctor&apos;s Workspace.</p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        {/* ── Check In ── */}
        <section className="rounded-2xl border p-5" style={card}>
          <div className="mb-4 flex items-center gap-2 font-semibold">
            <UserPlus size={18} style={{ color: primaryColor }} /> Check In Patient
          </div>

          <label className="mb-1 block text-xs opacity-60">Find patient (name or Patient Card No.)</label>
          <div className="relative mb-2">
            <Search size={15} className="pointer-events-none absolute left-3 top-2.5 opacity-50" />
            <input
              type="text"
              className={`${input} pl-9 pr-9`}
              style={{ borderColor: colors.border }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g., Ada Okafor or MRN-0012"
              aria-label="Find patient (name or Patient Card No.)"
            />
            {searchingPatients ? (
              <Loader2 size={15} className="absolute right-3 top-2.5 animate-spin opacity-50" />
            ) : search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-2 rounded-md p-0.5 opacity-60 hover:opacity-100"
              >
                <X size={15} />
              </button>
            ) : null}
          </div>

          {selected && (
            <div
              className="mb-2 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
              style={{ borderColor: primaryColor, background: `${primaryColor}14` }}
            >
              <div className="min-w-0 truncate">
                <span className="opacity-60">Selected patient: </span>
                <span className="font-semibold" data-no-translate>
                  {[selected.firstName, selected.middleName, selected.lastName].filter(Boolean).join(" ")}
                </span>
                {selected.mrn && (
                  <span className="ml-1.5 font-mono opacity-75" data-no-translate>
                    ({selected.mrn})
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setPatientId("");
                  setSelectedPatient(null);
                }}
                aria-label="Remove patient"
                className="shrink-0 rounded-md p-0.5 opacity-70 hover:opacity-100"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <div className="mb-4 max-h-44 overflow-auto rounded-xl border border-dashed p-1" style={{ borderColor: colors.border }}>
            {searchingPatients && visiblePatients.length === 0 ? (
              <div className="flex items-center justify-center gap-2 p-3 text-xs opacity-60">
                <Loader2 size={14} className="animate-spin" /> Searching patients…
              </div>
            ) : visiblePatients.length === 0 ? (
              <div className="p-3 text-center text-xs opacity-50">No patients found</div>
            ) : (
              visiblePatients.map((p) => {
                const isPicked = patientId === p._id;
                const displayName = [p.firstName, p.middleName, p.lastName].filter(Boolean).join(" ");
                return (
                  <button
                    key={p._id}
                    type="button"
                    onClick={() => {
                      setPatientId(p._id);
                      setSelectedPatient(p);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${isPicked ? "text-white" : "hover:bg-neutral-500/10"}`}
                    style={isPicked ? { background: primaryColor } : undefined}
                  >
                    <span className="min-w-0 truncate" data-no-translate>
                      <span className="block truncate font-medium">{displayName}</span>
                      {p.phone && <span className="block truncate text-[11px] opacity-70">{p.phone}</span>}
                    </span>
                    <span className="shrink-0 font-mono text-xs opacity-75" data-no-translate>
                      {p.mrn}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <CustomDropdown label="Visit type" value={type} onChange={(v) => setType(v as VisitType)} options={VISIT_TYPES} placeholder="Select visit type..." />
            <CustomDropdown label="Priority" value={priority} onChange={(v) => setPriority(v as QueuePriority)} options={PRIORITIES} placeholder="Select priority..." />
            {deptOptions.length > 1 && (
              <div className="col-span-2">
                <CustomDropdown
                  label="Department"
                  value={departmentId}
                  onChange={setDepartmentId}
                  options={deptOptions}
                  searchable={deptOptions.length > 5}
                  placeholder="Select department..."
                />
              </div>
            )}
            {hmoOn && <div className="col-span-2">
              <label className="mb-1 block text-xs opacity-60">Pays by</label>
              <div className="flex gap-2">
                {(["cash", "hmo"] as const).map((pm) => (
                  <ActionButton key={pm} className="flex-1" variant={payer === pm ? "primary" : "secondary"} onClick={() => setPayer(pm)}>
                    {pm === "cash" ? "Cash" : "HMO / Insurance"}
                  </ActionButton>
                ))}
              </div>
            </div>}
            {payer === "hmo" && (
              <>
                {covers.length > 0 ? (
                  <div className="col-span-2">
                    <label className="mb-1 block text-xs opacity-60">HMO cover</label>
                    <Select
                      value={coverId}
                      onChange={setCoverId}
                      placeholder="Choose cover"
                      options={[
                        { value: "", label: "Not on file — type HMO name instead" },
                        ...covers.map((c) => ({ value: c._id, label: `${c.payer?.name} · ${c.enrolleeId}${c.plan ? ` · ${c.plan}` : ""}`, hint: c.usable ? "Valid cover" : c.problem, disabled: !c.usable })),
                      ]}
                    />
                    {chosenCover && <p className="mt-1 text-xs text-green-600">Eligible today · HMO covers {chosenCover.payer?.coveragePercent}%{chosenCover.payer?.copayPercent ? `, patient co-pay ${chosenCover.payer.copayPercent}%` : ""}</p>}
                    {!covers.some((c) => c.usable) && <p className="mt-1 text-xs text-red-500">No valid cover. Update it under HMO &amp; Insurance → Enrollees, or check in as cash.</p>}
                  </div>
                ) : (
                  patientId && <p className="col-span-2 text-xs opacity-60">No HMO cover registered for this patient. Register them under <a className="underline" href="/dashboard/hmo?tab=enrollees">HMO &amp; Insurance → Enrollees</a> so eligibility and claims work automatically.</p>
                )}
                {!coverId && <TextField label="HMO name" value={hmoName} onChange={setHmoName} placeholder="e.g., Hygeia HMO" />}
                <TextField label="PA / Auth code" value={paCode} onChange={setPaCode} placeholder="e.g., PA-2026-00123" />
              </>
            )}
            <div className="col-span-2">
              <TextField label="Chief complaint" value={complaint} onChange={setComplaint} placeholder="Enter chief complaint... e.g., Fever for 3 days" />
            </div>
            <div className="col-span-2">
              <CustomSearchableMultiStaffDropdown
                label="Assign doctor (optional)"
                value={doctorIds}
                members={staff}
                onChange={setDoctorIds}
                placeholder="Select attending doctor... (or leave in the pool)"
              />
            </div>
          </div>

          <ActionButton className="mt-5 w-full" icon={<UserPlus size={16} />} loading={checkingIn} disabled={!patientId} onClick={submitCheckIn}>
            {selected ? `Check in ${selected.firstName}` : "Check In Patient"}
          </ActionButton>
        </section>

        {/* ── Live board ── */}
        <section className="rounded-2xl border p-5" style={card}>
          <div className="mb-4 flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <Stethoscope size={18} style={{ color: primaryColor }} /> Live Queue
            </span>
            <span className="rounded-full bg-neutral-500/10 px-2 py-0.5 text-xs opacity-70">{board.length} in clinic</span>
          </div>

          {loading && board.length === 0 ? (
            <div className="flex justify-center py-10"><Loader2 className="animate-spin opacity-50" /></div>
          ) : board.length === 0 ? (
            <div className="py-10 text-center text-sm opacity-50">The queue is empty.</div>
          ) : (
            <ul className="space-y-2">
              {board.map((v) => (
                <li
                  key={v._id}
                  className="rounded-xl border p-3 transition hover:shadow-sm"
                  style={{
                    borderColor: colors.border,
                    borderLeftWidth: 4,
                    borderLeftStyle: "solid",
                    borderLeftColor: v.priority === "emergency" ? "#dc2626" : v.priority === "urgent" ? "#d97706" : primaryColor,
                  }}
                >
                  <div className="flex items-start gap-3">
                    <UserAvatar user={v.patient} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-semibold">{fullName(v.patient)}</span>
                        <PriorityBadge priority={v.priority} />
                        <StatusBadge status={v.status} />
                      </div>
                      <div className="mt-0.5 text-xs opacity-60">
                        {v.patient?.mrn} · waiting {waitTime(v.checkedInAt)} ·{" "}
                        {v.assignedDoctors.length ? (
                          `Dr ${v.assignedDoctors.map((d) => d.lastName ?? d.firstName).join(", Dr ")}`
                        ) : (
                          <span className="font-medium text-amber-600">Unassigned</span>
                        )}
                      </div>
                      <div className="mt-1.5"><VitalsStrip vitals={v.vitals} compact /></div>
                    </div>
                    <button onClick={() => askCancel(v)} className="shrink-0 p-1 opacity-50 hover:text-red-500 hover:opacity-100" title="Cancel visit" aria-label="Cancel visit">
                      <XCircle size={16} />
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 sm:pl-12">
                    {!hasVitals(v.vitals) && v.status !== "waiting_triage" && (
                      <ActionButton size="sm" variant="secondary" icon={<HeartPulse size={12} />} onClick={() => sendToTriage(v)}>
                        To triage
                      </ActionButton>
                    )}
                    <ActionButton size="sm" variant="secondary" icon={<UserPlus size={12} />} onClick={() => setAssigning(v)}>
                      {v.assignedDoctors.length ? "Reassign" : "Assign"}
                    </ActionButton>
                    <Link href={`/dashboard/doctor/${v._id}`} className="ml-auto text-xs font-semibold" style={{ color: primaryColor }}>
                      Open workspace →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {facilityId && (
        <AssignDoctorModal open={!!assigning} onClose={() => setAssigning(null)} facilityId={facilityId} visit={assigning} onDone={reload} />
      )}
      <ConfirmModal state={confirm} busy={busy} onCancel={() => setConfirm(null as any)} onConfirm={doCancel} ui={ui} />
    </div>
  );
}
