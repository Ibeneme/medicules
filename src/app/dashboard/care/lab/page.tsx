"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FlaskConical, Loader2, Save } from "lucide-react";
import { useAppDispatch } from "@/api/hooks";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useToast } from "@/contexts/toast-context";
import { useTheme } from "@/contexts/theme-context";
import { fetchLabRequests, updateTestResult, type LabRequest, type LabTestResultItem } from "@/api/slices/labsSlice";
import { ActionButton, CustomDropdown, TextField, ToggleSwitch } from "@/components/ui/items";
import { Header, Tabs } from "@/components/clinical/ModuleChrome";

/* Laboratory — simple request list + clean result entry. */

type TestStatus = LabTestResultItem["status"];
const DONE: TestStatus[] = ["resulted", "verified", "cancelled"];
const STATUS_OPTIONS = [
  { value: "collected", label: "Sample collected" },
  { value: "processing", label: "Processing" },
  { value: "resulted", label: "Resulted" },
  { value: "verified", label: "Verified" },
];
const who = (p: LabRequest["patient"]) =>
  typeof p === "string" ? "Patient" : [p.firstName, p.lastName].filter(Boolean).join(" ") || "Patient";

type Draft = { resultValue: string; resultUnit: string; referenceRange: string; status: string; isAbnormal: boolean; specialNotes: string };

export default function LabQueuePage() {
  const dispatch = useAppDispatch();
  const { facilityId } = useFacilityId();
  const { showToast } = useToast();
  const { colors, primaryColor } = useTheme();
  const [tab, setTab] = useState<"pending" | "done">("pending");
  const [items, setItems] = useState<LabRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null); // `${requestId}:${testId}`
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!facilityId) return;
    const r = await dispatch(fetchLabRequests({ facilityId }));
    if (fetchLabRequests.fulfilled.match(r)) setItems(((r.payload as any)?.data ?? []) as LabRequest[]);
    setLoading(false);
  }, [dispatch, facilityId]);

  useEffect(() => {
    void load();
  }, [load]);

  // flatten to one row per test — that's how the bench works
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items
      .flatMap((req) => req.tests.map((test) => ({ req, test })))
      .filter(({ test }) => (tab === "pending" ? !DONE.includes(test.status) : DONE.includes(test.status) && test.status !== "cancelled"))
      .filter(({ req, test }) => !t || [who(req.patient), test.name, typeof req.patient === "string" ? "" : req.patient.mrn ?? ""].some((x) => x.toLowerCase().includes(t)));
  }, [items, tab, q]);

  function edit(req: LabRequest, test: LabTestResultItem) {
    setOpen(`${req._id}:${test._id}`);
    setDraft({
      resultValue: test.resultValue ?? "",
      resultUnit: test.resultUnit ?? "",
      referenceRange: test.referenceRange ?? "",
      status: test.status === "ordered" || test.status === "collecting_sample" ? "resulted" : test.status,
      isAbnormal: !!test.isAbnormal,
      specialNotes: (test as any).specialNotes ?? "",
    });
  }

  async function save(req: LabRequest, test: LabTestResultItem) {
    if (!facilityId || !draft || !test._id) return;
    if ((draft.status === "resulted" || draft.status === "verified") && !draft.resultValue.trim()) {
      return showToast("Enter the result value first", "error");
    }
    setSaving(true);
    const r = await dispatch(
      updateTestResult({
        facilityId,
        requestId: req._id,
        testId: test._id,
        payload: {
          resultValue: draft.resultValue || undefined,
          resultUnit: draft.resultUnit || undefined,
          referenceRange: draft.referenceRange || undefined,
          isAbnormal: draft.isAbnormal,
          specialNotes: draft.specialNotes || undefined,
          sampleCollected: true,
          status: draft.status as TestStatus,
        },
      }),
    );
    setSaving(false);
    if (updateTestResult.fulfilled.match(r)) {
      showToast(`${test.name} saved for ${who(req.patient)}`, "success");
      setOpen(null);
      void load();
    } else showToast((r.payload as string) ?? "Could not save result", "error");
  }

  const pendingCount = items.flatMap((r) => r.tests).filter((t) => !DONE.includes(t.status)).length;
  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-4 md:p-6">
      <Header title="Laboratory" subtitle="Tests ordered by the doctors. Enter the result — it shows up in the patient's workspace." q={q} setQ={setQ} placeholder="Search patient, MRN or test..." />
      <Tabs value={tab} onChange={(v) => setTab(v as any)} primaryColor={primaryColor} border={colors.border} tabs={[{ key: "pending", label: loading ? "Waiting" : `Waiting (${pendingCount})` }, { key: "done", label: "Results ready" }]} />
      <section className="rounded-2xl border" style={{ background: colors.shadeBg, borderColor: colors.border }}>
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="animate-spin opacity-50" /></div>
        ) : rows.length === 0 ? (
          <p className="py-12 text-center text-sm opacity-60">{tab === "pending" ? "No tests waiting." : "No results yet."}</p>
        ) : (
          <ul className="divide-y" style={{ borderColor: colors.border }}>
            {rows.map(({ req, test }) => {
              const key = `${req._id}:${test._id}`;
              return (
                <li key={key} className="p-4" style={{ borderColor: colors.border }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-semibold">
                        <FlaskConical size={14} style={{ color: primaryColor }} /> {test.name}
                        {req.priority !== "routine" && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase text-red-600">{req.priority}</span>}
                      </div>
                      <div className="text-xs opacity-60">
                        {who(req.patient)} · {typeof req.patient === "string" ? "" : req.patient.mrn} · ordered {new Date(req.orderedAt).toLocaleString()}
                      </div>
                    </div>
                    {test.resultValue ? (
                      <span className={`text-sm font-semibold ${test.isAbnormal ? "text-red-600" : ""}`}>
                        {test.resultValue} {test.resultUnit} {test.referenceRange ? <span className="text-xs font-normal opacity-60">(ref {test.referenceRange})</span> : null}
                      </span>
                    ) : null}
                    <ActionButton size="sm" variant={open === key ? "secondary" : "primary"} onClick={() => (open === key ? setOpen(null) : edit(req, test))}>
                      {open === key ? "Close" : test.resultValue ? "Edit result" : "Enter result"}
                    </ActionButton>
                  </div>

                  {open === key && draft && (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                      <TextField label="Result value" value={draft.resultValue} onChange={(v) => setDraft({ ...draft, resultValue: v })} placeholder="e.g., Positive (++)" />
                      <TextField label="Unit" value={draft.resultUnit} onChange={(v) => setDraft({ ...draft, resultUnit: v })} placeholder="e.g., g/dL" />
                      <TextField label="Reference range" value={draft.referenceRange} onChange={(v) => setDraft({ ...draft, referenceRange: v })} placeholder="e.g., 12.0 – 16.0" />
                      <CustomDropdown label="Status" value={draft.status} onChange={(v) => setDraft({ ...draft, status: v })} options={STATUS_OPTIONS} placeholder="Select status..." />
                      <div className="flex items-end pb-1">
                        <ToggleSwitch checked={draft.isAbnormal} onChange={(v: boolean) => setDraft({ ...draft, isAbnormal: v })} label="Abnormal result" description="Flags it red for the doctor" />
                      </div>
                      <div className="md:col-span-3">
                        <TextField label="Notes" value={draft.specialNotes} onChange={(v) => setDraft({ ...draft, specialNotes: v })} multiline rows={2} placeholder="e.g., Sample slightly haemolysed; repeat advised." />
                      </div>
                      <div className="flex justify-end md:col-span-3">
                        <ActionButton icon={<Save size={14} />} loading={saving} onClick={() => save(req, test)}>
                          Save result
                        </ActionButton>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
