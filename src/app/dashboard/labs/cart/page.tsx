"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlaskConical, Plus, Receipt, Search, ShoppingCart, Trash2 } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { useAccess } from "@/hooks/useAccess";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useBilling } from "@/hooks/useBilling";
import { useToast } from "@/contexts/toast-context";
import { browseLabTests, checkoutLabsCart, clearCartPreview, fetchCartContext, fetchLabsCartContext, previewLabsCart, type PatientLookupResult } from "@/api/slices/cartsSlice";
import { PatientNumberLookup } from "@/components/dashboard/carts/PatientNumberLookup";
import { Alert, BillingPage, EmptyBox, PrimaryButton, Row, SectionCard, SelectInput, useBillingUI } from "@/components/dashboard/billing/BillingUI";

type Line = { testId: string; name: string };

function LabsCartInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const patientIdParam = searchParams.get("patientId") || "";
  const dispatch = useAppDispatch();
  const { facilityId } = useFacilityId();
  const { money } = useBilling();
  const { ui, border } = useBillingUI();
  const { showToast } = useToast();
  const { can } = useAccess();
  // Defense-in-depth: RouteGuard already requires labs.write to reach this page; gate the checkout
  // button too — same belt-and-suspenders pattern as PayLinkPanel's billing.collect check.
  const canCheckout = can("labs.write");
  const carts = useAppSelector((s) => s.carts);

  const [patient, setPatient] = useState<PatientLookupResult | null>(null);
  const [consultationId, setConsultationId] = useState<string | undefined>(undefined);
  const [lines, setLines] = useState<Line[]>([]);
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState<"routine" | "urgent" | "stat">("routine");
  const [checkingOut, setCheckingOut] = useState(false);

  useEffect(() => {
    if (!facilityId || !patientIdParam || patient) return;
    dispatch(fetchCartContext({ facilityId, patientId: patientIdParam })).then((r: any) => {
      const ctx = r.payload?.data;
      if (ctx?.patient) setPatient(ctx.patient);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, patientIdParam]);

  useEffect(() => {
    if (!facilityId || !patient) return;
    dispatch(fetchLabsCartContext({ facilityId, patientId: patient._id })).then((r: any) => {
      const ctx = r.payload?.data;
      if (ctx) {
        setConsultationId(ctx.consultationId || undefined);
        setLines((ctx.suggested || []).map((t: any) => ({ testId: t._id, name: t.name })));
      }
    });
  }, [dispatch, facilityId, patient]);

  useEffect(() => {
    if (!facilityId) return;
    const t = setTimeout(() => dispatch(browseLabTests({ facilityId, search: search.trim() || undefined })), 300);
    return () => clearTimeout(t);
  }, [dispatch, facilityId, search]);

  const addTest = (testId: string, name: string) => setLines((ls) => (ls.some((l) => l.testId === testId) ? ls : [...ls, { testId, name }]));
  const removeLine = (testId: string) => setLines((ls) => ls.filter((l) => l.testId !== testId));

  const sig = useMemo(() => JSON.stringify(lines.map((l) => l.testId).sort()), [lines]);
  const requested = useRef("");
  useEffect(() => {
    if (!facilityId) return;
    if (!lines.length) { dispatch(clearCartPreview()); requested.current = ""; return; }
    const t = setTimeout(() => {
      requested.current = sig;
      dispatch(previewLabsCart({ facilityId, patientId: patient?._id, testCatalogIds: lines.map((l) => l.testId) }));
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, sig]);

  const preview = requested.current === sig ? carts.preview : null;

  const onPay = async () => {
    if (!facilityId || !patient || !lines.length) return;
    setCheckingOut(true);
    try {
      const res = await dispatch(checkoutLabsCart({ facilityId, patientId: patient._id, consultationId, testCatalogIds: lines.map((l) => l.testId), priority })).unwrap();
      showToast("Bill created — tests are ordered automatically on payment", "success");
      router.push(`/dashboard/billing/invoices/${res.data.invoice._id}`);
    } catch (e) {
      showToast(typeof e === "string" ? e : "Could not create the bill", "error");
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <BillingPage title="Laboratory cart" icon={FlaskConical} description="Find a patient, select tests, and collect payment — paying automatically orders the tests into the Lab Queue.">
      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-2">
          <SectionCard title="Patient">
            <PatientNumberLookup value={patient} onFound={(p) => { setPatient(p); setLines([]); setConsultationId(undefined); }} />
          </SectionCard>
          <SectionCard title="Add tests">
            <div className="flex items-center gap-2.5 rounded-2xl px-4 py-2.5" style={{ backgroundColor: ui.inner }}>
              <Search size={14} className="shrink-0 opacity-40" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tests…" className="w-full bg-transparent text-sm outline-none placeholder:opacity-45" style={{ color: ui.text }} />
            </div>
            <ul className="mt-3 max-h-[380px] space-y-1.5 overflow-y-auto pr-1">
              {carts.labTests.map((t) => (
                <li key={t._id}>
                  <button type="button" onClick={() => addTest(t._id, t.name)} className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition hover:opacity-90" style={{ backgroundColor: ui.inner }}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{t.name}</p>
                      <p className="mt-0.5 text-[11px] opacity-55"><span className="font-mono">{t.code}</span>{!t.billable && <span className="ml-2 text-amber-600">Not priced</span>}</p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{money(t.price)}</span>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white" style={{ backgroundColor: "var(--brand-primary, #29AB29)" }}><Plus size={15} /></span>
                  </button>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
        <div className="space-y-5 lg:col-span-3">
          <SectionCard title={`Cart${lines.length ? ` (${lines.length})` : ""}`} right={
            <SelectInput value={priority} onChange={(v) => setPriority(v as any)} options={[{ value: "routine", label: "Routine" }, { value: "urgent", label: "Urgent" }, { value: "stat", label: "STAT" }]} />
          }>
            {lines.length === 0 ? (
              <EmptyBox icon={ShoppingCart} title="No tests selected" hint="Look up a patient or add tests from the list." />
            ) : (
              <div className="space-y-2">
                {lines.map((l) => (
                  <div key={l.testId} className="flex items-center gap-3 rounded-2xl p-3" style={{ backgroundColor: ui.inner }}>
                    <p className="min-w-0 flex-1 truncate text-sm font-medium">{l.name}</p>
                    <button type="button" onClick={() => removeLine(l.testId)} className="rounded-lg p-1.5 text-red-500 opacity-70 hover:opacity-100"><Trash2 size={15} /></button>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
          {lines.length > 0 && (
            <SectionCard title="Total">
              <div className="space-y-2.5">
                <Row label="Subtotal" value={preview?.priced ? money(preview.priced.total) : carts.previewing ? "Calculating…" : "—"} />
                <div className="my-2 border-t" style={{ borderColor: border }} />
                <Row strong label="Total to pay" value={preview?.priced ? money(preview.priced.total) : "—"} />
              </div>
              {!!preview?.unbillable?.length && <Alert tone="warning">Some tests aren&apos;t priced in the billing catalog yet and are excluded from this bill.</Alert>}
              {!patient && <Alert tone="info">Look up a patient to bill this cart to.</Alert>}
              {!canCheckout && <Alert tone="warning">You don&apos;t have permission to check out this cart.</Alert>}
              <div className="flex justify-end pt-1">
                <PrimaryButton icon={Receipt} disabled={!patient || !preview?.priced || checkingOut || !canCheckout} onClick={onPay}>
                  {checkingOut ? "Creating bill…" : "Create bill & collect payment"}
                </PrimaryButton>
              </div>
              <p className="text-right text-[11px] opacity-50">On payment, these tests are ordered automatically and land in the Laboratory Queue.</p>
            </SectionCard>
          )}
        </div>
      </div>
    </BillingPage>
  );
}

export default function LabsCartPage() {
  // useSearchParams needs a Suspense boundary in the App Router
  return (
    <Suspense fallback={null}>
      <LabsCartInner />
    </Suspense>
  );
}
