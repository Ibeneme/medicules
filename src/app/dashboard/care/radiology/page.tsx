"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Save, ScanLine } from "lucide-react";
import { useAppDispatch } from "@/api/hooks";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useToast } from "@/contexts/toast-context";
import { useTheme } from "@/contexts/theme-context";
import {
  fetchImagingRequests,
  updateImagingRequestStatus,
  updateRequestResult,
  type Modality,
} from "@/api/slices/radiologySlice";
import { ActionButton, CustomDropdown, TextField } from "@/components/ui/items";
import { Header, Tabs } from "@/components/clinical/ModuleChrome";

/* Radiology — simple imaging order queue + findings / impression / attachment link. */

const MODALITY_LABEL: Partial<Record<Modality, string>> = { xray: "X-Ray", ultrasound: "Ultrasound", ct: "CT", mri: "MRI" };
const FILTERS = [
  { value: "", label: "All scan types" },
  { value: "xray", label: "X-Ray" },
  { value: "ultrasound", label: "Ultrasound" },
  { value: "ct", label: "CT" },
  { value: "mri", label: "MRI" },
];
const who = (p: any) => (typeof p === "string" ? "Patient" : [p?.firstName, p?.lastName].filter(Boolean).join(" ") || "Patient");

/** Findings, impression and link are stored together in the request's final result. */
function compose(d: { findings: string; impression: string; link: string }) {
  return [`FINDINGS:\n${d.findings.trim()}`, `IMPRESSION:\n${d.impression.trim()}`, d.link.trim() ? `ATTACHMENT: ${d.link.trim()}` : ""]
    .filter(Boolean)
    .join("\n\n");
}
function parse(text?: string) {
  const grab = (label: string) => text?.match(new RegExp(`${label}:\\n?([\\s\\S]*?)(?=\\n\\n[A-Z]+:|$)`))?.[1]?.trim() ?? "";
  return { findings: grab("FINDINGS"), impression: grab("IMPRESSION"), link: text?.match(/ATTACHMENT:\s*(\S+)/)?.[1] ?? "" };
}

export default function RadiologyQueuePage() {
  const dispatch = useAppDispatch();
  const { facilityId } = useFacilityId();
  const { showToast } = useToast();
  const { colors, primaryColor } = useTheme();
  const [tab, setTab] = useState<"pending" | "reported">("pending");
  const [modality, setModality] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState({ findings: "", impression: "", link: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!facilityId) return;
    const r = await dispatch(fetchImagingRequests({ facilityId, limit: 200 }));
    if (fetchImagingRequests.fulfilled.match(r)) setItems(((r.payload as any)?.data ?? []) as any[]);
    setLoading(false);
  }, [dispatch, facilityId]);

  useEffect(() => {
    void load();
  }, [load]);

  const isReported = (r: any) => !!r.result?.finalResult || r.status === "reported";
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items
      .filter((r) => r.status !== "cancelled")
      .filter((r) => (tab === "pending" ? !isReported(r) : isReported(r)))
      .filter((r) => !modality || r.modality === modality)
      .filter((r) => !t || [who(r.patient), r.procedureName, r.accessionNumber ?? ""].some((x: string) => x.toLowerCase().includes(t)));
  }, [items, tab, modality, q]);

  async function save(r: any) {
    if (!facilityId) return;
    if (!draft.findings.trim() || !draft.impression.trim()) return showToast("Findings and impression are required", "error");
    setSaving(true);
    const res = await dispatch(updateRequestResult({ facilityId, requestId: r._id, finalResult: compose(draft) }));
    if (updateRequestResult.fulfilled.match(res)) {
      await dispatch(updateImagingRequestStatus({ facilityId, requestId: r._id, status: "reported" }));
      showToast(`${r.procedureName} reported for ${who(r.patient)}`, "success");
      setOpen(null);
      void load();
    } else showToast((res.payload as string) ?? "Could not save the report", "error");
    setSaving(false);
  }

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-4 md:p-6">
      <Header title="Radiology" subtitle="Scan orders from the doctors. Write findings and impression — they go straight to the patient's record." q={q} setQ={setQ} placeholder="Search patient, procedure or accession..." />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Tabs value={tab} onChange={(v) => setTab(v as any)} primaryColor={primaryColor} border={colors.border} tabs={[{ key: "pending", label: "Waiting" }, { key: "reported", label: "Reported" }]} />
        <div className="w-full sm:w-48">
          <CustomDropdown value={modality} onChange={setModality} options={FILTERS} placeholder="Filter by scan type..." />
        </div>
      </div>
      <section className="rounded-2xl border" style={{ background: colors.shadeBg, borderColor: colors.border }}>
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="animate-spin opacity-50" /></div>
        ) : rows.length === 0 ? (
          <p className="py-12 text-center text-sm opacity-60">{tab === "pending" ? "No scans waiting." : "No reports yet."}</p>
        ) : (
          <ul className="divide-y" style={{ borderColor: colors.border }}>
            {rows.map((r) => (
              <li key={r._id} className="p-4" style={{ borderColor: colors.border }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-semibold">
                      <ScanLine size={14} style={{ color: primaryColor }} /> {r.procedureName}
                      <span className="rounded-full bg-neutral-500/10 px-2 py-0.5 text-[11px]">{MODALITY_LABEL[r.modality as Modality] ?? r.modality}</span>
                      {r.priority !== "routine" && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase text-red-600">{r.priority}</span>}
                    </div>
                    <div className="text-xs opacity-60">
                      {who(r.patient)} · {r.bodyPart} · {r.clinicalIndication}
                    </div>
                  </div>
                  <ActionButton
                    size="sm"
                    variant={open === r._id ? "secondary" : "primary"}
                    onClick={() => {
                      if (open === r._id) return setOpen(null);
                      setOpen(r._id);
                      setDraft(parse(r.result?.finalResult));
                    }}
                  >
                    {open === r._id ? "Close" : isReported(r) ? "View / amend" : "Write report"}
                  </ActionButton>
                </div>
                {open === r._id && (
                  <div className="mt-4 space-y-3">
                    <TextField label="Findings" value={draft.findings} onChange={(v) => setDraft({ ...draft, findings: v })} multiline rows={4} placeholder="e.g., Patchy opacities in the right lower zone. No pleural effusion. Heart size normal." />
                    <TextField label="Impression" value={draft.impression} onChange={(v) => setDraft({ ...draft, impression: v })} multiline rows={2} placeholder="e.g., Right lower lobe pneumonia." />
                    <TextField label="Image / report link (optional)" value={draft.link} onChange={(v) => setDraft({ ...draft, link: v })} placeholder="e.g., https://pacs.clinic.ng/study/12345" />
                    <div className="flex justify-end">
                      <ActionButton icon={<Save size={14} />} loading={saving} onClick={() => save(r)}>
                        Save report
                      </ActionButton>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
