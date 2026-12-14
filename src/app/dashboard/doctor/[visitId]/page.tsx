"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  FileText,
  FlaskConical,
  HeartPulse,
  Loader2,
  Pill,
  ScanLine,
  Send,
  Sparkles,
  Stethoscope,
  UserPlus,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useToast } from "@/contexts/toast-context";
import { useTheme } from "@/contexts/theme-context";
import {
  closeVisit,
  fetchVisitDetail,
  fetchVisits,
  setVisitStatus,
  LOCATION_LABEL,
  type BoardVisit,
  type PersonLite,
  type Visit,
} from "@/api/slices/visitsSlice";
import { startConsultation, updateSoap, completeConsultation } from "@/api/slices/clinicalSlice";
import { runAiDiagnosis, runAiSummary } from "@/api/slices/aiSlice";
import { fetchPrescriptions, type Prescription } from "@/api/slices/pharmacySlice";
import { fetchLabRequests, type LabRequest } from "@/api/slices/labsSlice";
import { createImagingRequest, fetchImagingRequests, type Modality } from "@/api/slices/radiologySlice";
import { createAppointment } from "@/api/slices/appointmentsSlice";
import { fetchDepartments } from "@/api/slices/facilitiesSlice";
import { ERxPanel, LabCartPanel } from "@/components/doctor/OrdersPanel";
import { ComplianceChecklist, type CheckItem, type PolicyItem } from "@/components/clinical/ComplianceChecklist";
import { fetchComplianceRules } from "@/api/slices/complianceSlice";
import AiUpgradeNotice from "@/components/ai/AiUpgradeNotice";
import {
  ActionButton,
  CustomDropdown,
  CustomPopupDatePicker,
  TextField,
  UserAvatar,
} from "@/components/ui/items";
import {
  AssignDoctorModal,
  PriorityBadge,
  QuickVitalsForm,
  ReferModal,
  StatusBadge,
  VitalsStrip,
  ageFrom,
  fullName,
  hasVitals,
  useStaff,
} from "@/components/clinical/shared";

/* Patient Clinical Workspace — one page for the whole consultation. */

type Soap = { subjective: string; objective: string; assessment: string; plan: string };
const EMPTY_SOAP: Soap = { subjective: "", objective: "", assessment: "", plan: "" };
const consultKey = (visitId: string) => `medicules.consult.${visitId}`;

/** Common working diagnoses in Nigerian primary care (ICD-10). AI suggestions are merged in. */
const COMMON_DX = [
  ["B54", "Malaria, unspecified"],
  ["A01.0", "Typhoid fever"],
  ["J06.9", "Acute upper respiratory infection"],
  ["J18.9", "Pneumonia, unspecified"],
  ["A09", "Gastroenteritis / infectious diarrhoea"],
  ["N39.0", "Urinary tract infection"],
  ["I10", "Essential (primary) hypertension"],
  ["E11.9", "Type 2 diabetes mellitus"],
  ["K29.7", "Gastritis, unspecified"],
  ["D64.9", "Anaemia, unspecified"],
  ["M54.5", "Low back pain"],
  ["R51", "Headache"],
  ["L30.9", "Dermatitis, unspecified"],
  ["O26.9", "Pregnancy-related condition"],
  ["Z00.0", "General medical examination"],
] as const;

const MODALITIES: { value: Modality; label: string }[] = [
  { value: "xray", label: "X-Ray" },
  { value: "ultrasound", label: "Ultrasound" },
  { value: "ct", label: "CT scan" },
  { value: "mri", label: "MRI" },
];

export default function PatientWorkspacePage() {
  const { visitId } = useParams<{ visitId: string }>();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { facilityId } = useFacilityId();
  const { showToast } = useToast();
  const { colors, primaryColor } = useTheme();
  const staff = useStaff(facilityId);
  const departments = useAppSelector((s) => s.facilities.departments) as any[];
  const summary = useAppSelector((s) => s.ai.summary);
  const diagnostics = useAppSelector((s) => s.ai.diagnostics);
  const liveTick = useAppSelector((s) => s.visits.liveTick);

  const [visit, setVisit] = useState<BoardVisit | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [consultationId, setConsultationId] = useState<string | null>(null);
  const [soap, setSoap] = useState<Soap>(EMPTY_SOAP);
  const [diagnosis, setDiagnosis] = useState("");
  const [starting, setStarting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [referOpen, setReferOpen] = useState(false);
  const [showVitalsForm, setShowVitalsForm] = useState(false);

  // context column data
  const [pastVisits, setPastVisits] = useState<Visit[]>([]);
  const [rx, setRx] = useState<Prescription[]>([]);
  const [labs, setLabs] = useState<LabRequest[]>([]);
  const [imaging, setImaging] = useState<any[]>([]);

  // radiology quick order
  const [img, setImg] = useState({ modality: "" as Modality | "", procedure: "", bodyPart: "", indication: "" });
  const [ordering, setOrdering] = useState(false);

  // follow-up booking
  const [fu, setFu] = useState({ startAt: "", reason: "", doctorId: "" });
  const [booking, setBooking] = useState(false);
  const [followUpAt, setFollowUpAt] = useState<string | null>(null);
  const [allergiesReviewed, setAllergiesReviewed] = useState(false);
  const [policies, setPolicies] = useState<PolicyItem[]>([]);
  const [acknowledged, setAcknowledged] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    if (!facilityId || !visitId) return;
    const res = await dispatch(fetchVisitDetail({ facilityId, visitId }));
    if (fetchVisitDetail.fulfilled.match(res)) {
      setVisit(res.payload);
      setLoadError(null);
    } else setLoadError(res.payload ?? "Could not load this patient");
  }, [dispatch, facilityId, visitId]);

  useEffect(() => {
    void load();
  }, [load, liveTick]);

  useEffect(() => {
    if (visitId) setConsultationId(sessionStorage.getItem(consultKey(visitId)));
  }, [visitId]);

  useEffect(() => {
    if (facilityId && departments.length === 0) void dispatch(fetchDepartments(facilityId) as any);
  }, [dispatch, facilityId, departments.length]);

  // patient context (past visits, meds, labs, imaging) — once we know the patient
  const patientId = visit?.patient?._id;
  useEffect(() => {
    if (!facilityId || !patientId) return;
    void (async () => {
      const [v, p, l, i] = await Promise.all([
        dispatch(fetchVisits({ facilityId, patientId, limit: 10 })),
        dispatch(fetchPrescriptions({ facilityId, patientId })),
        dispatch(fetchLabRequests({ facilityId, patientId })),
        dispatch(fetchImagingRequests({ facilityId, patientId, limit: 10 })),
      ]);
      if (fetchVisits.fulfilled.match(v)) setPastVisits(v.payload.items.filter((x) => x._id !== visitId));
      if (fetchPrescriptions.fulfilled.match(p)) setRx((p.payload as any)?.data ?? []);
      if (fetchLabRequests.fulfilled.match(l)) setLabs(((l.payload as any)?.data ?? []) as LabRequest[]);
      if (fetchImagingRequests.fulfilled.match(i)) setImaging(((i.payload as any)?.data ?? []) as any[]);
    })();
  }, [dispatch, facilityId, patientId, visitId, liveTick]);

  // Facility policies the doctor must acknowledge at sign-off (Workspace → Compliance rules).
  useEffect(() => {
    if (!facilityId) return;
    void (async () => {
      const r = await dispatch(fetchComplianceRules({ facilityId, mandatory: true, limit: 50 }));
      if (!fetchComplianceRules.fulfilled.match(r)) return;
      const CLINICAL = ["clinical_safety", "documentation", "infection_control"];
      setPolicies(
        (r.payload.data ?? [])
          .filter((x) => x.status === "active" && CLINICAL.includes(x.category) && (x.appliesTo?.length ? x.appliesTo.some((m) => m === "all" || m === "patients") : true))
          .map((x) => ({ id: x._id, code: x.code, title: x.title, requirement: x.requirement })),
      );
    })();
  }, [facilityId, dispatch]);

  const gated = !!visit && !hasVitals(visit.vitals) && visit.priority !== "emergency";
  const closed = !!visit && !visit.open;

  async function startConsult() {
    if (!facilityId || !visit) return;
    setStarting(true);
    try {
      const res = await dispatch(
        startConsultation({
          facilityId,
          payload: { patientId: visit.patient._id, chiefComplaint: visit.chiefComplaint, encounterType: visit.type },
        }),
      );
      const id = startConsultation.fulfilled.match(res) ? ((res.payload as any)?.data?._id ?? null) : null;
      if (!id) throw new Error((res.payload as string) || "Could not start the consultation");
      sessionStorage.setItem(consultKey(visit._id), id);
      setConsultationId(id);
      setSoap((s) => ({ ...s, subjective: s.subjective || visit.chiefComplaint || "" }));
      if (visit.status !== "with_doctor") {
        const st = await dispatch(setVisitStatus({ facilityId, visitId: visit._id, status: "with_doctor" }));
        if (setVisitStatus.rejected.match(st)) showToast(st.payload ?? "Could not update status", "error");
      }
      showToast("Consultation started", "success");
    } catch (e: any) {
      showToast(e?.message || "Could not start the consultation", "error");
    } finally {
      setStarting(false);
    }
  }

  function noteWithDiagnosis(): Soap {
    if (!diagnosis) return soap;
    const line = `Dx: ${diagnosis}`;
    return soap.assessment.includes(line) ? soap : { ...soap, assessment: `${line}${soap.assessment ? `\n${soap.assessment}` : ""}` };
  }

  async function save(complete: boolean) {
    if (!facilityId || !consultationId || !visit) return;
    setSaving(true);
    try {
      const note = noteWithDiagnosis();
      setSoap(note);
      const r = await dispatch(updateSoap({ facilityId, id: consultationId, payload: note }));
      if (updateSoap.rejected.match(r)) throw new Error((r.payload as string) || "Could not save the note");
      if (complete) {
        const done = await dispatch(
          completeConsultation({
            facilityId,
            id: consultationId,
            payload: {
              allergiesReviewed,
              policiesAcknowledged: [...acknowledged],
              followUpRequired: !!followUpAt,
              followUpDate: followUpAt ?? undefined,
            },
          }),
        );
        if (completeConsultation.rejected.match(done)) throw new Error((done.payload as string) || "Could not sign off the consultation");
        const c = await dispatch(closeVisit({ facilityId, visitId: visit._id, cancelled: false }));
        if (closeVisit.rejected.match(c)) throw new Error(c.payload ?? "Could not close the visit");
        sessionStorage.removeItem(consultKey(visit._id));
        showToast("Consultation completed", "success");
        router.push("/dashboard/doctor");
      } else {
        showToast("Note saved", "success");
      }
    } catch (e: any) {
      showToast(e?.message || "Could not save the note", "error");
    } finally {
      setSaving(false);
    }
  }

  async function flagForTriage() {
    if (!facilityId || !visit) return;
    const r = await dispatch(setVisitStatus({ facilityId, visitId: visit._id, status: "waiting_triage" }));
    if (setVisitStatus.fulfilled.match(r)) showToast("Flagged for the triage nurse", "success");
    else showToast(r.payload ?? "Could not flag", "error");
    void load();
  }

  async function orderImaging() {
    if (!facilityId || !visit) return;
    if (!img.modality || !img.procedure.trim() || !img.bodyPart.trim() || !img.indication.trim()) {
      return showToast("Fill modality, procedure, body part and indication", "error");
    }
    setOrdering(true);
    const r = await dispatch(
      createImagingRequest({
        facilityId,
        payload: {
          patientId: visit.patient._id,
          consultationId: consultationId || undefined,
          modality: img.modality,
          procedureName: img.procedure.trim(),
          bodyPart: img.bodyPart.trim(),
          clinicalIndication: img.indication.trim(),
          priority: visit.priority === "emergency" ? "stat" : visit.priority === "urgent" ? "urgent" : "routine",
        } as any,
      }),
    );
    setOrdering(false);
    if (createImagingRequest.fulfilled.match(r)) {
      showToast("Scan requested — sent to Radiology", "success");
      setImg({ modality: "", procedure: "", bodyPart: "", indication: "" });
      setImaging((x) => [((r.payload as any)?.data ?? r.payload) as any, ...x]);
    } else showToast((r.payload as string) ?? "Could not request the scan", "error");
  }

  async function bookFollowUp() {
    if (!facilityId || !visit) return;
    const departmentId = visit.department || departments[0]?._id || departments[0]?.id;
    if (!fu.startAt) return showToast("Pick the follow-up date", "error");
    if (!departmentId) return showToast("No department set up for appointments", "error");
    setBooking(true);
    const doc = staff.find((s) => s._id === fu.doctorId);
    const r = await dispatch(
      createAppointment({
        facilityId,
        payload: {
          kind: "follow_up",
          patientId: visit.patient._id,
          departmentId,
          title: "Follow-up visit",
          reason: fu.reason || `Follow-up for ${visit.chiefComplaint || "today's visit"}`,
          notes: doc ? `Preferred doctor: Dr ${fullName(doc)}` : undefined,
          startAt: fu.startAt,
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      }),
    );
    setBooking(false);
    if (createAppointment.fulfilled.match(r)) {
      showToast(`Follow-up booked for ${new Date(fu.startAt).toLocaleString()}`, "success");
      setFollowUpAt(fu.startAt);
      setFu({ startAt: "", reason: "", doctorId: "" });
    } else showToast((r.payload as string) ?? "Could not book the follow-up", "error");
  }

  const dxOptions = useMemo(() => {
    const ai = (diagnostics.data?.differentials ?? []).map((d) => {
      const code = d.icdSuggestions?.[0]?.code;
      const label = `${d.condition}${code ? ` (${code})` : ""} · AI`;
      return { value: `${d.condition}${code ? ` [${code}]` : ""}`, label };
    });
    const common = COMMON_DX.map(([code, name]) => ({ value: `${name} [${code}]`, label: `${name} (${code})` }));
    return [...ai, ...common];
  }, [diagnostics.data]);

  const doctorOptions = staff.map((s) => ({ value: s._id, label: `Dr ${fullName(s)}` }));
  const card = { background: colors.shadeBg, borderColor: colors.border };
  const sum = summary.data?.summary;

  if (loadError) {
    return (
      <div className="mx-auto max-w-3xl p-6 text-center">
        <p className="mb-4 text-sm text-red-600">{loadError}</p>
        <ActionButton variant="secondary" icon={<ArrowLeft size={14} />} onClick={() => router.push("/dashboard/doctor")}>
          Back to Queue
        </ActionButton>
      </div>
    );
  }
  if (!visit) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin opacity-50" />
      </div>
    );
  }

  const p = visit.patient;
  const allergies = p?.allergies ?? [];

  // ── sign-off compliance ──
  const filled = (v: string) => v.trim().length >= 3;
  const pendingLabs = labs.flatMap((r) => r.tests).filter((t) => !["resulted", "verified", "cancelled"].includes(t.status)).length;
  const pendingScans = imaging.filter((r) => r.status !== "cancelled" && !r.result?.finalResult && r.status !== "reported").length;
  const checks: CheckItem[] = [
    { key: "vitals", label: "Vitals recorded", ok: hasVitals(visit.vitals), hint: "Record vitals above", level: "required" },
    { key: "hpi", label: "Complaint & history", ok: filled(soap.subjective), level: "required" },
    { key: "exam", label: "Examination findings", ok: filled(soap.objective), level: "required" },
    { key: "dx", label: "Diagnosis / assessment", ok: !!diagnosis || filled(soap.assessment), hint: "Pick an ICD diagnosis or write an assessment", level: "required" },
    { key: "plan", label: "Management plan", ok: filled(soap.plan), level: "required" },
    {
      key: "results",
      label: pendingLabs + pendingScans ? `${pendingLabs + pendingScans} result(s) still pending` : "All results back",
      ok: pendingLabs + pendingScans === 0 || !!followUpAt,
      hint: "book a follow-up so the results are reviewed",
      level: "advisory",
    },
  ];
  const signOffReady = checks.every((c) => c.level !== "required" || c.ok) && allergiesReviewed && policies.every((x) => acknowledged.has(x.id));

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4 md:p-6">
      {/* ─────────────── sticky header ─────────────── */}
      <header className="-mx-3 mb-5 border-b px-3 py-3 backdrop-blur sm:-mx-4 sm:px-4 md:sticky md:top-0 md:z-20 md:-mx-6 md:px-6" style={{ background: `${colors.shadeBgSecond}e6`, borderColor: colors.border }}>
        <div className="flex flex-wrap items-center gap-3">
          <ActionButton size="sm" variant="secondary" icon={<ArrowLeft size={13} />} onClick={() => router.push("/dashboard/doctor")}>
            <span className="hidden sm:inline">Back to Queue</span>
          </ActionButton>
          <UserAvatar user={p} size="md" />
          <div className="min-w-0 flex-1 basis-[180px]">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-semibold sm:text-lg">{fullName(p)}</h1>
              <PriorityBadge priority={visit.priority} />
              <StatusBadge status={visit.status} />
              {visit.location !== "opd" && (
                <span className="rounded-full border px-2 py-0.5 text-[11px]" style={{ borderColor: colors.border }}>
                  {LOCATION_LABEL[visit.location]}
                </span>
              )}
            </div>
            <div className="text-xs opacity-60">
              {p?.mrn} · {ageFrom(p?.dateOfBirth)} · {p?.gender ?? "—"} · {p?.phone ?? "no phone"} · {visit.payer === "hmo" ? `HMO ${visit.hmoName ?? ""}` : "Cash"}
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 xl:w-auto">
          {allergies.length > 0 ? (
            <span className="flex items-center gap-1 rounded-full bg-red-500/15 px-3 py-1 text-xs font-semibold text-red-600">
              <AlertTriangle size={12} /> Allergies: {allergies.map((a) => a.substance).join(", ")}
            </span>
          ) : (
            <span className="rounded-full bg-neutral-500/10 px-3 py-1 text-xs opacity-70">No known allergies</span>
          )}
          {!closed && (
            <div className="flex flex-wrap gap-2">
              <ActionButton size="sm" variant="secondary" icon={<UserPlus size={13} />} onClick={() => setAssignOpen(true)}>
                Reassign Doctor
              </ActionButton>
              <ActionButton size="sm" variant="secondary" icon={<Send size={13} />} onClick={() => setReferOpen(true)}>
                Refer / Transfer
              </ActionButton>
            </div>
          )}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="-mx-1 max-w-full overflow-x-auto px-1"><VitalsStrip vitals={visit.vitals} /></div>
          <div className="text-xs opacity-60">
            {visit.assignedDoctors.length ? `Dr ${visit.assignedDoctors.map((d) => fullName(d)).join(", Dr ")}` : "No doctor assigned"}
          </div>
        </div>
      </header>

      <AiUpgradeNotice className="mb-4" />

      {/* ─────────────── vitals gate ─────────────── */}
      {gated && !closed && (
        <section className="mb-5 rounded-2xl border border-amber-400/60 bg-amber-500/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2">
              <HeartPulse className="mt-0.5 text-amber-600" size={18} />
              <div>
                <div className="font-semibold text-amber-700">Vitals required before consultation</div>
                <div className="text-sm opacity-80">Record them here now, or send the patient back to the triage nurse.</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <ActionButton size="sm" variant="secondary" onClick={flagForTriage}>
                Flag for triage nurse
              </ActionButton>
              <ActionButton size="sm" icon={<HeartPulse size={13} />} onClick={() => setShowVitalsForm((x) => !x)}>
                {showVitalsForm ? "Hide form" : "Enter vitals now"}
              </ActionButton>
            </div>
          </div>
          {showVitalsForm && facilityId && (
            <div className="mt-4">
              <QuickVitalsForm
                facilityId={facilityId}
                visit={visit}
                compact
                onSaved={() => {
                  setShowVitalsForm(false);
                  void load();
                }}
              />
            </div>
          )}
        </section>
      )}

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* ─────────────── main column ─────────────── */}
        <div className="space-y-5">
          <section className="rounded-2xl border p-4 sm:p-5" style={card}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold">
                <ClipboardList size={18} style={{ color: primaryColor }} /> Consultation
              </span>
              {!consultationId && !closed ? (
                <ActionButton icon={<Stethoscope size={14} />} loading={starting} disabled={gated} onClick={startConsult}>
                  {gated ? "Record vitals to start" : "Start consultation"}
                </ActionButton>
              ) : (
                <ActionButton
                  size="sm"
                  icon={<Sparkles size={13} />}
                  loading={diagnostics.loading}
                  disabled={closed}
                  onClick={() => {
                    if (!facilityId) return;
                    if (!soap.subjective.trim()) return showToast("Type the complaint/HPI first, then AI will help", "error");
                    void dispatch(runAiDiagnosis({ facilityId, payload: { patientId: p._id, symptoms: soap.subjective } }));
                  }}
                >
                  AI Assist
                </ActionButton>
              )}
            </div>

            <fieldset disabled={!consultationId || closed} className="space-y-4 disabled:opacity-60">
              <TextField
                label="Chief complaint & history of present illness"
                value={soap.subjective}
                onChange={(v) => setSoap((s) => ({ ...s, subjective: v }))}
                multiline
                rows={4}
                placeholder="Enter chief complaint... e.g., Fever and headache for 3 days, worse at night, no vomiting."
              />
              <TextField
                label="Clinical examination"
                value={soap.objective}
                onChange={(v) => setSoap((s) => ({ ...s, objective: v }))}
                multiline
                rows={3}
                placeholder="e.g., Febrile, mildly pale, not jaundiced. Chest clear. Abdomen soft, non-tender."
              />
              <CustomDropdown
                label="Working diagnosis (ICD)"
                value={diagnosis}
                onChange={setDiagnosis}
                options={dxOptions}
                searchable
                placeholder="Search diagnosis, e.g., Malaria..."
              />
              <TextField
                label="Assessment notes"
                value={soap.assessment}
                onChange={(v) => setSoap((s) => ({ ...s, assessment: v }))}
                multiline
                rows={2}
                placeholder="e.g., Likely uncomplicated malaria; rule out typhoid."
              />
              <TextField
                label="Plan"
                value={soap.plan}
                onChange={(v) => setSoap((s) => ({ ...s, plan: v }))}
                multiline
                rows={2}
                placeholder="e.g., ACT for 3 days, paracetamol PRN, review with MP result in 48h."
              />
            </fieldset>

            {diagnostics.data && (
              <div className="mt-4 rounded-xl border border-dashed p-3 text-sm" style={{ borderColor: colors.border }}>
                <div className="mb-2 flex items-center gap-1.5 font-medium" style={{ color: primaryColor }}>
                  <Sparkles size={14} /> AI suggestions — review before you apply
                </div>
                {diagnostics.data.redFlags?.length > 0 && (
                  <div className="mb-2 flex items-start gap-1.5 rounded-lg bg-red-500/10 p-2 text-red-600">
                    <AlertTriangle size={14} className="mt-0.5" /> {diagnostics.data.redFlags.join("; ")}
                  </div>
                )}
                <ul className="space-y-1.5">
                  {diagnostics.data.differentials.slice(0, 4).map((d, i) => {
                    const code = d.icdSuggestions?.[0]?.code;
                    return (
                      <li key={i} className="flex items-center justify-between gap-2">
                        <span>
                          <b>{d.condition}</b> <span className="text-xs opacity-60">({d.likelihood}){code ? ` · ${code}` : ""}</span>
                        </span>
                        <ActionButton size="sm" variant="secondary" onClick={() => setDiagnosis(`${d.condition}${code ? ` [${code}]` : ""}`)}>
                          Use as diagnosis
                        </ActionButton>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {consultationId && !closed && (
              <ComplianceChecklist
                checks={checks}
                allergiesReviewed={allergiesReviewed}
                onAllergiesReviewed={setAllergiesReviewed}
                allergySummary={allergies.length ? `On file: ${allergies.map((a) => a.substance).join(", ")}` : "None on file — confirm the patient has no allergies"}
                policies={policies}
                acknowledged={acknowledged}
                onToggle={(id) =>
                  setAcknowledged((prev) => {
                    const n = new Set(prev);
                    if (n.has(id)) n.delete(id);
                    else n.add(id);
                    return n;
                  })
                }
              />
            )}
            {consultationId && !closed && (
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <ActionButton variant="secondary" loading={saving} onClick={() => save(false)}>
                  Save note
                </ActionButton>
                <ActionButton icon={<CheckCircle2 size={14} />} loading={saving} disabled={!signOffReady} onClick={() => save(true)}>
                  Complete &amp; close visit
                </ActionButton>
              </div>
            )}
          </section>

          {/* quick orders */}
          {facilityId && !closed && (
            <section className="rounded-2xl border p-4 sm:p-5" style={card}>
              <div className="mb-4 flex items-center gap-2 font-semibold">
                <Pill size={18} style={{ color: primaryColor }} /> Quick orders
                <span className="text-xs font-normal opacity-60">— goes straight to Pharmacy, Lab and Radiology</span>
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                <ERxPanel facilityId={facilityId} patientId={p._id} consultationId={consultationId} />
                <LabCartPanel facilityId={facilityId} patientId={p._id} consultationId={consultationId} />
              </div>
              <div className="mt-6 border-t pt-5" style={{ borderColor: colors.border }}>
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <ScanLine size={16} style={{ color: primaryColor }} /> Radiology scan
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <CustomDropdown
                    label="Modality"
                    value={img.modality}
                    onChange={(v) => setImg((s) => ({ ...s, modality: v as Modality }))}
                    options={MODALITIES}
                    placeholder="Select scan type..."
                  />
                  <TextField label="Procedure" value={img.procedure} onChange={(v) => setImg((s) => ({ ...s, procedure: v }))} placeholder="e.g., Chest X-ray PA view" />
                  <TextField label="Body part" value={img.bodyPart} onChange={(v) => setImg((s) => ({ ...s, bodyPart: v }))} placeholder="e.g., Chest" />
                  <TextField
                    label="Clinical indication"
                    value={img.indication}
                    onChange={(v) => setImg((s) => ({ ...s, indication: v }))}
                    placeholder="e.g., Persistent cough, rule out pneumonia"
                  />
                </div>
                <div className="mt-3 flex justify-end">
                  <ActionButton size="sm" icon={<ScanLine size={13} />} loading={ordering} onClick={orderImaging}>
                    Request scan
                  </ActionButton>
                </div>
              </div>
            </section>
          )}

          {/* follow-up */}
          {!closed && (
            <section className="rounded-2xl border p-4 sm:p-5" style={card}>
              <div className="mb-4 flex items-center gap-2 font-semibold">
                <CalendarPlus size={18} style={{ color: primaryColor }} /> Book next appointment
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <CustomPopupDatePicker
                  label="Follow-up date & time"
                  value={fu.startAt}
                  onChange={(v) => setFu((s) => ({ ...s, startAt: v }))}
                  minDate={new Date().toISOString().slice(0, 10)}
                  placeholder="Select follow-up date..."
                />
                <TextField label="Visit reason" value={fu.reason} onChange={(v) => setFu((s) => ({ ...s, reason: v }))} placeholder="e.g., Review MP result" />
                <CustomDropdown
                  label="Doctor"
                  value={fu.doctorId}
                  onChange={(v) => setFu((s) => ({ ...s, doctorId: v }))}
                  options={doctorOptions}
                  searchable={doctorOptions.length > 5}
                  placeholder="Select attending doctor..."
                />
              </div>
              <div className="mt-3 flex justify-end">
                <ActionButton size="sm" icon={<CalendarPlus size={13} />} loading={booking} onClick={bookFollowUp}>
                  Book follow-up
                </ActionButton>
              </div>
            </section>
          )}
        </div>

        {/* ─────────────── context column ─────────────── */}
        <aside className="space-y-4">
          <section className="rounded-2xl border p-4" style={card}>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <HeartPulse size={16} style={{ color: primaryColor }} /> Vitals
            </div>
            {hasVitals(visit.vitals) ? (
              <>
                <VitalsStrip vitals={visit.vitals} />
                {visit.vitals?.alertReasons?.length ? (
                  <div className="mt-3 rounded-lg bg-red-500/10 p-2 text-xs text-red-600">{visit.vitals.alertReasons.join("; ")}</div>
                ) : null}
                {visit.vitals?.notes && <p className="mt-2 text-xs opacity-70">“{visit.vitals.notes}”</p>}
                <p className="mt-2 text-[11px] opacity-50">
                  {new Date(visit.vitals!.recordedAt!).toLocaleString()} · by{" "}
                  {typeof visit.vitals?.recordedBy === "object" ? fullName(visit.vitals.recordedBy) : "staff"}
                </p>
              </>
            ) : (
              <p className="text-xs text-amber-600">Not recorded for this visit yet.</p>
            )}
          </section>

          <section className="rounded-2xl border p-4" style={card}>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <FileText size={16} style={{ color: primaryColor }} /> History
              <button
                className="ml-auto flex items-center gap-1 text-xs font-medium"
                style={{ color: primaryColor }}
                onClick={() => facilityId && dispatch(runAiSummary({ facilityId, payload: { patientId: p._id, includeAi: true } }))}
              >
                {summary.loading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} AI summary
              </button>
            </div>
            {sum && (
              <div className="mb-3 space-y-1 rounded-lg bg-neutral-500/5 p-2 text-xs">
                {sum.activeDiagnoses.length > 0 && <div><b>Chronic:</b> {sum.activeDiagnoses.slice(0, 4).map((d) => d.title).join(", ")}</div>}
                {sum.recentMedications.length > 0 && <div><b>Recent meds:</b> {sum.recentMedications.slice(0, 4).map((m) => m.name).join(", ")}</div>}
                {summary.data?.disclaimer && <div className="italic opacity-60">{summary.data.disclaimer}</div>}
              </div>
            )}
            <div className="text-[11px] font-semibold uppercase opacity-50">Past visits</div>
            {pastVisits.length === 0 ? (
              <p className="text-xs opacity-60">First visit here.</p>
            ) : (
              <ul className="mt-1 space-y-1 text-xs">
                {pastVisits.slice(0, 5).map((v) => (
                  <li key={v._id} className="flex justify-between gap-2">
                    <span className="truncate">{v.chiefComplaint || v.type.replace("_", " ")}</span>
                    <span className="shrink-0 opacity-60">{new Date(v.checkedInAt).toLocaleDateString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border p-4" style={card}>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Pill size={16} style={{ color: primaryColor }} /> Medications
            </div>
            {rx.length === 0 ? (
              <p className="text-xs opacity-60">None prescribed.</p>
            ) : (
              <ul className="space-y-1 text-xs">
                {rx.slice(0, 6).flatMap((r) =>
                  r.items.map((it) => (
                    <li key={`${r._id}-${it._id}`} className="flex justify-between gap-2">
                      <span className="truncate">{it.name} {it.dosage ? `· ${it.dosage}` : ""} {it.frequency ?? ""}</span>
                      <span className="shrink-0 capitalize opacity-60">{it.status.replace("_", " ")}</span>
                    </li>
                  )),
                )}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border p-4" style={card}>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <FlaskConical size={16} style={{ color: primaryColor }} /> Lab &amp; imaging results
            </div>
            {labs.length === 0 && imaging.length === 0 ? (
              <p className="text-xs opacity-60">No tests yet.</p>
            ) : (
              <ul className="space-y-1 text-xs">
                {labs.slice(0, 5).flatMap((l) =>
                  l.tests.map((t, i) => (
                    <li key={`${l._id}-${t._id ?? i}`} className="flex justify-between gap-2">
                      <span className="truncate">{t.name}</span>
                      <span className={`shrink-0 ${t.isAbnormal ? "font-semibold text-red-600" : "opacity-60"}`}>
                        {t.resultValue ? `${t.resultValue}${t.resultUnit ? ` ${t.resultUnit}` : ""}` : t.status.replace("_", " ")}
                      </span>
                    </li>
                  )),
                )}
                {imaging.slice(0, 4).map((r) => (
                  <li key={r._id} className="flex justify-between gap-2">
                    <span className="truncate">{r.procedureName}</span>
                    <span className="shrink-0 capitalize opacity-60">{r.result?.finalResult ? "Reported" : String(r.status ?? "").replace("_", " ")}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border p-4" style={card}>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Send size={16} style={{ color: primaryColor }} /> Referrals &amp; handoffs
            </div>
            {visit.referrals.length === 0 && !(visit.handoffs?.length) ? (
              <p className="text-xs opacity-60">No referrals or handoffs on this visit.</p>
            ) : (
              <ol className="space-y-2 border-l pl-3 text-xs" style={{ borderColor: colors.border }}>
                {(visit.handoffs ?? []).map((h, i) => {
                  // Handoff ids are not populated; resolve names from the visit's doctors.
                  const name = (p: string | PersonLite) => {
                    const id = typeof p === "string" ? p : p._id;
                    const hit = typeof p === "object" ? p : visit.assignedDoctors.find((d) => d._id === id);
                    return hit ? `Dr ${hit.lastName ?? fullName(hit)}` : "a doctor";
                  };
                  return (
                    <li key={h._id ?? `h${i}`}>
                      <div className="font-semibold">⇄ Assigned to {h.to.map(name).join(", ") || "pool"}</div>
                      {h.note ? <div className="opacity-70">{h.note}</div> : null}
                      <div className="opacity-50">{new Date(h.at).toLocaleString()}</div>
                    </li>
                  );
                })}
                {visit.referrals.map((r) => (
                  <li key={r._id}>
                    <div className="font-semibold">
                      → {LOCATION_LABEL[r.destination]} <PriorityBadge priority={r.urgency} />
                    </div>
                    <div className="opacity-70">{r.reason}</div>
                    <div className="opacity-50">
                      {new Date(r.at).toLocaleString()} · {typeof r.by === "object" ? `Dr ${fullName(r.by)}` : ""}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>

      {facilityId && (
        <>
          <AssignDoctorModal open={assignOpen} onClose={() => setAssignOpen(false)} facilityId={facilityId} visit={visit} onDone={load} />
          <ReferModal
            open={referOpen}
            onClose={() => setReferOpen(false)}
            facilityId={facilityId}
            visit={visit}
            onDone={(dest) => (dest === "external" ? router.push("/dashboard/doctor") : void load())}
          />
        </>
      )}
    </div>
  );
}
