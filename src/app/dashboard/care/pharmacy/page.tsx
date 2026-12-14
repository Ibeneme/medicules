"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2, Pill } from "lucide-react";
import { useAppDispatch } from "@/api/hooks";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useToast } from "@/contexts/toast-context";
import { useTheme } from "@/contexts/theme-context";
import {
  dispensePrescription,
  fetchPrescriptions,
  verifyPrescription,
  type Prescription,
} from "@/api/slices/pharmacySlice";
import { ActionButton } from "@/components/ui/items";
import { Header, Tabs } from "@/components/clinical/ModuleChrome";

/* Pharmacy — simple prescription queue: Pending → Dispensed, one-click dispense. */

const PENDING = ["pending", "verified", "partially_dispensed"];
const who = (p: Prescription["patient"]) =>
  typeof p === "string" ? "Patient" : [p.firstName, p.lastName].filter(Boolean).join(" ") || "Patient";
const mrn = (p: Prescription["patient"]) => (typeof p === "string" ? "" : p.mrn ?? "");

export default function PharmacyQueuePage() {
  const dispatch = useAppDispatch();
  const { facilityId } = useFacilityId();
  const { showToast } = useToast();
  const { colors, primaryColor } = useTheme();
  const [tab, setTab] = useState<"pending" | "dispensed">("pending");
  const [items, setItems] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    if (!facilityId) return;
    const r = await dispatch(fetchPrescriptions({ facilityId }));
    if (fetchPrescriptions.fulfilled.match(r)) setItems(r.payload.data ?? []);
    setLoading(false);
  }, [dispatch, facilityId]);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items
      .filter((r) => (tab === "pending" ? PENDING.includes(r.status) : r.status === "dispensed"))
      .filter((r) => !t || [who(r.patient), mrn(r.patient), r.rxNumber].some((x) => x.toLowerCase().includes(t)));
  }, [items, tab, q]);

  async function dispense(rx: Prescription) {
    if (!facilityId) return;
    setBusyId(rx._id);
    try {
      if (rx.status === "pending") {
        const v = await dispatch(verifyPrescription({ facilityId, id: rx._id }));
        if (verifyPrescription.rejected.match(v)) throw new Error(v.payload);
      }
      const lines = rx.items
        .filter((it) => it.status !== "cancelled" && it.status !== "dispensed")
        .map((it) => ({ itemId: it._id, quantity: Math.max(0, it.quantityPrescribed - (it.quantityDispensed ?? 0)) }))
        .filter((l) => l.quantity > 0);
      if (lines.length === 0) throw new Error("Nothing left to dispense");
      const d = await dispatch(dispensePrescription({ facilityId, id: rx._id, payload: { items: lines } }));
      if (dispensePrescription.rejected.match(d)) throw new Error(d.payload);
      showToast(`${rx.rxNumber} dispensed to ${who(rx.patient)}`, "success");
      void load();
    } catch (e: any) {
      showToast(e?.message || "Could not dispense", "error");
    } finally {
      setBusyId(null);
    }
  }

  const card = { background: colors.shadeBg, borderColor: colors.border };
  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-4 md:p-6">
      <Header title="Pharmacy" subtitle="Prescriptions from the doctors arrive here. Check, then dispense." q={q} setQ={setQ} placeholder="Search patient, MRN or Rx number..." />
      <Tabs
        value={tab}
        onChange={(v) => setTab(v as any)}
        primaryColor={primaryColor}
        border={colors.border}
        tabs={[
          { key: "pending", label: `Pending (${items.filter((r) => PENDING.includes(r.status)).length})` },
          { key: "dispensed", label: "Dispensed" },
        ]}
      />
      <section className="rounded-2xl border" style={card}>
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="animate-spin opacity-50" /></div>
        ) : rows.length === 0 ? (
          <p className="py-12 text-center text-sm opacity-60">{tab === "pending" ? "No prescriptions waiting." : "Nothing dispensed yet."}</p>
        ) : (
          <ul className="divide-y" style={{ borderColor: colors.border }}>
            {rows.map((rx) => (
              <li key={rx._id} className="p-4" style={{ borderColor: colors.border }}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold">{who(rx.patient)}</span>
                    <span className="ml-2 text-xs opacity-60">{mrn(rx.patient)} · {rx.rxNumber} · {new Date(rx.prescribedAt).toLocaleString()}</span>
                  </div>
                  {tab === "pending" ? (
                    <ActionButton size="sm" icon={<CheckCircle2 size={13} />} loading={busyId === rx._id} onClick={() => dispense(rx)}>
                      Dispense
                    </ActionButton>
                  ) : (
                    <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-[11px] font-semibold text-green-600">Dispensed</span>
                  )}
                </div>
                <div className="-mx-1 overflow-x-auto px-1"><table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="text-[11px] uppercase opacity-50">
                    <tr><th className="py-1 font-medium">Drug</th><th className="font-medium">Dosage</th><th className="font-medium">Frequency</th><th className="font-medium">Duration</th><th className="font-medium">Qty</th><th className="font-medium">Instructions</th></tr>
                  </thead>
                  <tbody>
                    {rx.items.map((it) => (
                      <tr key={it._id}>
                        <td className="py-1"><Pill size={12} className="mr-1 inline" style={{ color: primaryColor }} />{it.name}</td>
                        <td>{it.dosage || "—"}</td>
                        <td>{it.frequency || "—"}</td>
                        <td>{it.duration || "—"}</td>
                        <td>{it.quantityDispensed ?? 0}/{it.quantityPrescribed}</td>
                        <td className="opacity-70">{it.instructions || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
