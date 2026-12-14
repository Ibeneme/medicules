"use client";

import DeptBoard, { type DeptConfig } from "@/components/clinical/DeptBoard";

const config: DeptConfig = {
  location: "theatre",
  title: "Surgical Theatre",
  subtitle: "Simple surgery schedule and log: who, what, when, pre-op ready, post-op notes.",
  empty: "No surgical cases scheduled.",
  tone: (r) => (r.preOpStatus === "ready" ? "routine" : r.preOpStatus === "consent_signed" ? "urgent" : undefined),
  fields: [
    { key: "procedure", label: "Procedure", type: "text", placeholder: "e.g., Emergency appendicectomy", summary: true },
    { key: "leadSurgeon", label: "Lead surgeon", type: "staff", placeholder: "Select lead surgeon...", summary: true },
    { key: "anaesthetist", label: "Anaesthetist", type: "staff", placeholder: "Select anaesthetist..." },
    { key: "scheduledAt", label: "Scheduled date & time", type: "date", placeholder: "Select surgery date & time...", summary: true },
    {
      key: "preOpStatus",
      label: "Pre-op status",
      type: "select",
      placeholder: "Select pre-op status...",
      options: [
        { value: "pending", label: "Pending work-up" },
        { value: "consent_signed", label: "Consent signed" },
        { value: "ready", label: "Ready for theatre" },
      ],
    },
    { key: "postOpNotes", label: "Post-op notes", type: "textarea", placeholder: "e.g., Procedure uneventful, EBL 100ml. Vitals stable. Commence oral sips in 6h." },
  ],
  actions: [
    { label: "Move to ward (post-op)", to: "ward" },
    { label: "Back to doctors", to: "opd", tone: "secondary" },
  ],
};

export default function TheatreBoardPage() {
  return <DeptBoard config={config} />;
}
