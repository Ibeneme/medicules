"use client";

import DeptBoard, { type DeptConfig } from "@/components/clinical/DeptBoard";

const config: DeptConfig = {
  location: "ward",
  title: "Inpatients & Wards",
  subtitle: "Who is on which bed, today's ward round note, and one-click discharge.",
  empty: "No admitted patients.",
  fields: [
    {
      key: "ward",
      label: "Ward",
      type: "select",
      placeholder: "Select ward...",
      summary: true,
      options: [
        { value: "Male Ward", label: "Male Ward" },
        { value: "Female Ward", label: "Female Ward" },
        { value: "Children's Ward", label: "Children's Ward" },
        { value: "Maternity / Labour Ward", label: "Maternity / Labour Ward" },
        { value: "Private Room", label: "Private Room" },
        { value: "ICU / HDU", label: "ICU / HDU" },
      ],
    },
    { key: "bed", label: "Bed number", type: "text", placeholder: "e.g., B-04", summary: true },
    { key: "admittedFor", label: "Admitted for", type: "text", placeholder: "e.g., Severe malaria" },
    { key: "roundNote", label: "Today's ward round note", type: "textarea", placeholder: "e.g., Day 2 on IV artesunate. Afebrile overnight, eating well. Plan: switch to oral ACT." },
  ],
  actions: [
    { label: "Send to theatre", to: "theatre", tone: "secondary" },
    { label: "Discharge", close: true, tone: "danger", confirm: "Discharge this patient and free the bed? Make sure the bill is settled." },
  ],
};

export default function WardsBoardPage() {
  return <DeptBoard config={config} />;
}
