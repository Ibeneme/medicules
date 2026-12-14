"use client";

import DeptBoard, { type DeptConfig } from "@/components/clinical/DeptBoard";

/** Naegele's rule: EDD = LMP + 280 days; GA in completed weeks. */
function derive(r: Record<string, string>): Record<string, string> {
  if (!r.lmp) return {};
  const lmp = new Date(r.lmp);
  if (Number.isNaN(+lmp)) return {};
  const edd = new Date(+lmp + 280 * 86400000);
  const ga = Math.floor((Date.now() - +lmp) / (7 * 86400000));
  return { edd: edd.toISOString(), gestationalAgeWeeks: String(Math.max(0, ga)) };
}

const config: DeptConfig = {
  location: "maternity",
  title: "Maternity & ANC",
  subtitle: "Antenatal profile on one card. EDD and gestational age fill in from the LMP.",
  empty: "No mothers on the ANC board.",
  derive,
  tone: (r) => (r.riskFlag === "high" ? "emergency" : r.riskFlag === "moderate" ? "urgent" : "routine"),
  fields: [
    { key: "lmp", label: "LMP", type: "date", placeholder: "Select last menstrual period..." },
    { key: "edd", label: "EDD (auto)", type: "date", placeholder: "Auto from LMP", summary: true },
    { key: "gestationalAgeWeeks", label: "Gestational age (weeks)", type: "number", placeholder: "e.g., 28", summary: true },
    { key: "gravida", label: "Gravida", type: "number", placeholder: "e.g., 2" },
    { key: "para", label: "Para", type: "number", placeholder: "e.g., 1" },
    { key: "fetalHeartRate", label: "Fetal heart rate (bpm)", type: "number", placeholder: "e.g., 140" },
    { key: "fundalHeight", label: "Fundal height (cm)", type: "number", placeholder: "e.g., 28" },
    {
      key: "riskFlag",
      label: "Risk",
      type: "select",
      placeholder: "Select risk level...",
      summary: true,
      options: [
        { value: "low", label: "Low risk" },
        { value: "moderate", label: "Moderate risk" },
        { value: "high", label: "High risk" },
      ],
    },
    { key: "nextAncDate", label: "Next ANC date", type: "date", placeholder: "Select next ANC visit..." },
    { key: "notes", label: "ANC notes", type: "textarea", placeholder: "e.g., BP stable, no oedema, fetal movements present. Continue haematinics." },
  ],
  actions: [
    { label: "Admit to labour ward", to: "ward" },
    { label: "Send to theatre (C/S)", to: "theatre", tone: "secondary" },
    { label: "Complete ANC visit", close: true, tone: "secondary", confirm: "Close today's ANC visit? The next ANC date stays on her record." },
  ],
};

export default function MaternityBoardPage() {
  return <DeptBoard config={config} />;
}
