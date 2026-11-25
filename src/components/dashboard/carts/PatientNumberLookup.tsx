"use client";

import { useState } from "react";
import { ScanLine, Search, UserRound, X } from "lucide-react";
import { useAppDispatch } from "@/api/hooks";
import { useFacilityId } from "@/hooks/useFacilityId";
import { lookupPatientByNumber, type PatientLookupResult } from "@/api/slices/cartsSlice";
import { useBillingUI } from "@/components/dashboard/billing/BillingUI";

/**
 * CARTS-AND-TEMPLATES: "support looking up a patient directly by patient number" — shared by every
 * cart-building screen (pharmacy/labs/radiology/surgical/emergency/ward). The patient number IS the
 * existing MRN (see patients.service.ts#lookupByPatientNumber); this is an EXACT lookup, distinct from
 * the fuzzy name/MRN/phone search `PatientPicker` already does for the general billing POS.
 */
export function PatientNumberLookup({
  value,
  onFound,
}: {
  value: PatientLookupResult | null;
  onFound: (p: PatientLookupResult | null) => void;
}) {
  const dispatch = useAppDispatch();
  const { facilityId } = useFacilityId();
  const { ui } = useBillingUI();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const find = async () => {
    const patientNumber = q.trim();
    if (!patientNumber || !facilityId) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await dispatch(lookupPatientByNumber({ facilityId, patientNumber })).unwrap();
      onFound(res.data);
      setQ("");
    } catch (e) {
      onFound(null);
      setErr(typeof e === "string" ? e : "No patient found with this patient number");
    } finally {
      setBusy(false);
    }
  };

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-2xl p-3" style={{ backgroundColor: ui.inner }}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/5"><UserRound size={16} /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{value.firstName} {value.lastName}</p>
          <p className="truncate text-[11px] opacity-55">{value.mrn}{value.phone ? ` · ${value.phone}` : ""}</p>
        </div>
        <button type="button" onClick={() => onFound(null)} className="rounded-lg p-1.5 opacity-60 hover:opacity-100" aria-label="Remove patient">
          <X size={15} />
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-2.5 rounded-2xl px-4 py-2.5" style={{ backgroundColor: ui.inner }}>
        <ScanLine size={14} className="shrink-0 opacity-40" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && find()}
          placeholder="Enter patient number (MRN) — e.g. MRN-000123"
          className="w-full bg-transparent text-sm outline-none placeholder:opacity-45"
          style={{ color: ui.text }}
        />
        <button
          type="button"
          onClick={find}
          disabled={busy || !q.trim()}
          className="flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-40"
          style={{ backgroundColor: "var(--brand-primary, #29AB29)" }}
        >
          <Search size={12} /> {busy ? "Finding…" : "Find"}
        </button>
      </div>
      {err && <p className="mt-1.5 text-[11px] text-red-500">{err}</p>}
    </div>
  );
}

export default PatientNumberLookup;
