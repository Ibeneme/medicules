"use client";

import DeptBoard, { type DeptConfig } from "@/components/clinical/DeptBoard";

const ACUITY = { red: "emergency", yellow: "urgent", green: "routine" } as const;

const config: DeptConfig = {
  location: "emergency",
  title: "Emergency / ER",
  subtitle: "Fast-track board. Red first. Stabilise, then admit, send to theatre or discharge.",
  empty: "No emergency patients right now.",
  tone: (r) => ACUITY[(r.acuity as keyof typeof ACUITY) ?? "red"] ?? "emergency",
  fields: [
    {
      key: "acuity",
      label: "Acuity",
      type: "select",
      placeholder: "Select acuity...",
      summary: true,
      options: [
        { value: "red", label: "Red — immediate" },
        { value: "yellow", label: "Yellow — urgent" },
        { value: "green", label: "Green — can wait" },
      ],
    },
    { key: "complaint", label: "Emergency complaint", type: "text", placeholder: "e.g., Road traffic accident, head injury", summary: true },
    { key: "stabilisation", label: "Immediate stabilisation notes", type: "textarea", placeholder: "e.g., O2 via face mask 6L, IV line secured, 1L N/S running, GCS 14/15." },
  ],
  actions: [
    { label: "Admit to ward", to: "ward" },
    { label: "Send to theatre", to: "theatre", tone: "secondary" },
    { label: "To doctors (OPD)", to: "opd", tone: "secondary" },
    { label: "Discharge", close: true, tone: "danger", confirm: "Discharge this patient from the ER and close the visit?" },
  ],
};

export default function EmergencyBoardPage() {
  return <DeptBoard config={config} />;
}
