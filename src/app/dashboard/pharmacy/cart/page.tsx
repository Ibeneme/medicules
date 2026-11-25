"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Minus, Plus, Receipt, Search, ShoppingCart, Trash2, XCircle } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { useAccess } from "@/hooks/useAccess";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useBilling } from "@/hooks/useBilling";
import { useToast } from "@/contexts/toast-context";
import {
  browseDrugs, checkoutPharmacyCart, clearLookedUpPatient, clearCartPreview,
  fetchCartContext, fetchPharmacyContext, previewPharmacyCart, type PatientLookupResult,
} from "@/api/slices/cartsSlice";
import { PatientNumberLookup } from "@/components/dashboard/carts/PatientNumberLookup";
import { Alert, BillingPage, EmptyBox, GhostButton, PrimaryButton, Row, SectionCard, useBillingUI } from "@/components/dashboard/billing/BillingUI";

type Line = { drugId: string; name: string; quantity: number; prescriptionItemId?: string };

function PharmacyCartInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const patientIdParam = searchParams.get("patientId") || "";
  const dispatch = useAppDispatch();
  const { facilityId } = useFacilityId();
  const { money } = useBilling();
  const { ui, border } = useBillingUI();
  const { showToast } = useToast();
  const { can } = useAccess();
  // Defense-in-depth: RouteGuard already blocks this whole page without pharmacy.dispense (checkout
  // dispenses on payment, same authority as the existing dispense action), but gate the action button
  // itself too — same belt-and-suspenders pattern as PayLinkPanel's billing.collect check.
  const canCheckout = can("pharmacy.dispense");
  const carts = useAppSelector((s) => s.carts);

  const [patient, setPatient] = useState<PatientLookupResult | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [search, setSearch] = useState("");
  const [checkingOut, setCheckingOut] = useState(false);

  // Deep link from elsewhere (e.g. the consultations patient list's "where payment is expected"
  // panel) — prefill the patient straight from their id, no MRN re-entry required.
  useEffect(() => {
    if (!facilityId || !patientIdParam || patient) return;
    dispatch(fetchCartContext({ facilityId, patientId: patientIdParam })).then((r: any) => {
      const ctx = r.payload?.data;
      if (ctx?.patient) setPatient(ctx.patient);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, patientIdParam]);

  // prefill from the patient's most recent, not-yet-dispensed prescription
  useEffect(() => {
    if (!facilityId || !patient) return;
    dispatch(fetchPharmacyContext({ facilityId, patientId: patient._id }));
  }, [dispatch, facilityId, patient]);

  useEffect(() => {
    const ctx = carts.pharmacyContext;
    if (ctx && patient && ctx.patient._id === patient._id) {
      setLines(ctx.items.filter((i) => i.drugId).map((i) => ({ drugId: i.drugId as string, name: i.name, quantity: i.quantity, prescriptionItemId: i.prescriptionItemId })));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carts.pharmacyContext]);

  useEffect(() => {
    if (!facilityId) return;
    const t = setTimeout(() => dispatch(browseDrugs({ facilityId, search: search.trim() || undefined })), 300);
    return () => clearTimeout(t);
  }, [dispatch, facilityId, search]);

  const addDrug = (drugId: string, name: string) =>
    setLines((ls) => (ls.some((l) => l.drugId === drugId) ? ls.map((l) => (l.drugId === drugId ? { ...l, quantity: l.quantity + 1 } : l)) : [...ls, { drugId, name, quantity: 1 }]));
  const setQty = (drugId: string, q: number) => setLines((ls) => ls.map((l) => (l.drugId === drugId ? { ...l, quantity: Math.max(1, Math.floor(q) || 1) } : l)));
  const removeLine = (drugId: string) => setLines((ls) => ls.filter((l) => l.drugId !== drugId));

  const sig = useMemo(() => JSON.stringify(lines.map((l) => [l.drugId, l.quantity])), [lines]);
  const requested = useRef("");
  useEffect(() => {
    if (!facilityId) return;
    if (!lines.length) { dispatch(clearCartPreview()); requested.current = ""; return; }
    const t = setTimeout(() => {
      requested.current = sig;
      dispatch(previewPharmacyCart({ facilityId, patientId: patient?._id, lines: lines.map((l) => ({ drugId: l.drugId, quantity: l.quantity })) }));
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, sig]);

  const preview = requested.current === sig ? carts.preview : null;
  const outOfStockIds = new Set((preview?.outOfStock || []).map((o) => o.drugId));
  const unbillableIds = new Set((preview?.unbillable || []).map((o: any) => o.drugId));

  const onPay = async () => {
    if (!facilityId || !patient || !lines.length) return;
    setCheckingOut(true);
    try {
      const res = await dispatch(checkoutPharmacyCart({
        facilityId, patientId: patient._id, lines: lines.map((l) => ({ drugId: l.drugId, quantity: l.quantity, prescriptionItemId: l.prescriptionItemId })),
      })).unwrap();
      showToast("Bill created — collect payment to dispense", "success");
      router.push(`/dashboard/billing/invoices/${res.data.invoice._id}`);
    } catch (e) {
      showToast(typeof e === "string" ? e : "Could not create the bill", "error");
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <BillingPage
      title="Pharmacy cart"
      icon={ShoppingCart}
      description="Find a patient, review what's in stock, and collect payment — paying automatically dispenses the drugs."
    >
      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-2">
          <SectionCard title="Patient" subtitle="Look up by patient number (MRN).">
            <PatientNumberLookup value={patient} onFound={(p) => { setPatient(p); setLines([]); dispatch(clearLookedUpPatient()); }} />
            {carts.pharmacyContext?.prescription && (
              <p className="mt-2 text-[11px] opacity-60">
                Pre-filled from prescription <span className="font-mono">{carts.pharmacyContext.prescription.rxNumber}</span> ({carts.pharmacyContext.prescription.status}).
              </p>
            )}
          </SectionCard>

          <SectionCard title="Add drugs">
            <div className="flex items-center gap-2.5 rounded-2xl px-4 py-2.5" style={{ backgroundColor: ui.inner }}>
              <Search size={14} className="shrink-0 opacity-40" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search drugs…" className="w-full bg-transparent text-sm outline-none placeholder:opacity-45" style={{ color: ui.text }} />
            </div>
            <ul className="mt-3 max-h-[380px] space-y-1.5 overflow-y-auto pr-1">
              {carts.drugs.map((d) => (
                <li key={d._id}>
                  <button
                    type="button"
                    onClick={() => addDrug(d._id, d.brandName || d.genericName)}
                    className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition hover:opacity-90"
                    style={{ backgroundColor: ui.inner }}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{d.brandName || d.genericName}</p>
                      <p className="mt-0.5 flex items-center gap-2 text-[11px] opacity-55">
                        <span className="font-mono">{d.code}</span>
                        {d.inStock ? <span className="text-emerald-600">In stock ({d.onHand})</span> : <span className="text-red-500">Out of stock</span>}
                        {!d.billable && <span className="text-amber-600">Not priced</span>}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{money(d.price)}</span>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white" style={{ backgroundColor: "var(--brand-primary, #29AB29)" }}><Plus size={15} /></span>
                  </button>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>

        <div className="space-y-5 lg:col-span-3">
          <SectionCard title={`Cart${lines.length ? ` (${lines.length})` : ""}`}>
            {lines.length === 0 ? (
              <EmptyBox icon={ShoppingCart} title="The cart is empty" hint="Look up a patient or add drugs from the list." />
            ) : (
              <div className="space-y-2">
                {lines.map((l) => {
                  const out = outOfStockIds.has(l.drugId);
                  const unbillable = unbillableIds.has(l.drugId);
                  return (
                    <div key={l.drugId} className="flex flex-wrap items-center gap-3 rounded-2xl p-3" style={{ backgroundColor: ui.inner }}>
                      <div className="min-w-0 flex-1 basis-40">
                        <p className="truncate text-sm font-medium">{l.name}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                          {out ? (
                            <span className="inline-flex items-center gap-1 text-red-500"><XCircle size={11} /> Not available — excluded from the bill</span>
                          ) : unbillable ? (
                            <span className="inline-flex items-center gap-1 text-amber-600"><XCircle size={11} /> Not priced in the catalog</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-600"><CheckCircle2 size={11} /> In stock — will dispense on payment</span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => setQty(l.drugId, l.quantity - 1)} disabled={l.quantity <= 1} className="flex h-8 w-8 items-center justify-center rounded-xl disabled:opacity-30" style={{ backgroundColor: ui.card }}><Minus size={13} /></button>
                        <input value={l.quantity} onChange={(e) => setQty(l.drugId, Number(e.target.value.replace(/\D/g, "")))} className="h-8 w-12 rounded-xl text-center text-sm outline-none" style={{ backgroundColor: ui.card, color: ui.text }} />
                        <button type="button" onClick={() => setQty(l.drugId, l.quantity + 1)} className="flex h-8 w-8 items-center justify-center rounded-xl" style={{ backgroundColor: ui.card }}><Plus size={13} /></button>
                      </div>
                      <button type="button" onClick={() => removeLine(l.drugId)} className="rounded-lg p-1.5 text-red-500 opacity-70 hover:opacity-100"><Trash2 size={15} /></button>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>

          {lines.length > 0 && (
            <SectionCard title="Total">
              <div className="space-y-2.5">
                <Row label="Drugs in stock & priced" value={preview?.priced ? money(preview.priced.total) : carts.previewing ? "Calculating…" : "—"} />
                <div className="my-2 border-t" style={{ borderColor: border }} />
                <Row strong label="Total to pay" value={preview?.priced ? money(preview.priced.total) : "—"} />
              </div>
              {!!preview?.outOfStock?.length && (
                <Alert tone="warning">{preview.outOfStock.length} drug(s) are out of stock and excluded from this bill — order more stock or substitute.</Alert>
              )}
              {!!preview?.unbillable?.length && (
                <Alert tone="warning">Some drugs aren&apos;t priced in the billing catalog yet (sync the pharmacy catalog under Billing → Catalog) and are excluded.</Alert>
              )}
              {!patient && <Alert tone="info">Look up a patient to bill this cart to.</Alert>}
              {!canCheckout && <Alert tone="warning">You don&apos;t have permission to check out this cart.</Alert>}
              <div className="flex justify-end pt-1">
                <PrimaryButton icon={Receipt} disabled={!patient || !preview?.priced || checkingOut || !canCheckout} onClick={onPay}>
                  {checkingOut ? "Creating bill…" : "Create bill & collect payment"}
                </PrimaryButton>
              </div>
              <p className="text-right text-[11px] opacity-50">Takes you to the invoice to collect cash/online payment — dispensing happens automatically the moment it&apos;s paid.</p>
            </SectionCard>
          )}
        </div>
      </div>
    </BillingPage>
  );
}

export default function PharmacyCartPage() {
  // useSearchParams needs a Suspense boundary in the App Router
  return (
    <Suspense fallback={null}>
      <PharmacyCartInner />
    </Suspense>
  );
}
