"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "@/components/access/guarded-link";
import { ArrowLeft, Search, Stethoscope, CheckCircle2, CreditCard, Clock, AlertTriangle } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { fetchPatients, startPendingConsultation, clearConsultationPayment } from "@/api/slices";
import { useTheme } from "@/contexts/theme-context";
import { PRIMARY_COLOR, getUI } from "@/constants/colors";
import { useFacilityId } from "@/hooks/useFacilityId";

/**
 * "Select patient for a new consultation" — the entry point to the payment-gate/credit flow.
 * Redeems an existing credit immediately when one is active; otherwise creates a pending
 * consultation (auto-deletes in 45 minutes if unpaid) and points staff to Billing to collect
 * payment, then lets them come back here and confirm once it's paid.
 */
function StartConsultationInner() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const patientIdParam = searchParams.get("patientId") || "";
  const { theme, colors } = useTheme();
  const isDark = theme === "dark";
  const border = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
  const ui = getUI(isDark, colors, border);
  const { facilityId } = useFacilityId();

  const { list } = useAppSelector((s) => s.patients);
  const [search, setSearch] = useState("");
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [result, setResult] = useState<{ consultationId: string; paymentStatus: "pending" | "cleared"; usedCredit: boolean; pendingExpiresAt?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const autoStarted = useRef(false);

  useEffect(() => {
    if (facilityId && search.trim().length >= 2) {
      dispatch(fetchPatients({ facilityId, search: search.trim(), limit: 10 }));
    }
  }, [dispatch, facilityId, search]);

  // Deep link from the consultations patient list's "where payment is expected" panel — jump
  // straight into the payment-gate/credit check for this patient instead of making staff search again.
  useEffect(() => {
    if (!facilityId || !patientIdParam || autoStarted.current) return;
    autoStarted.current = true;
    handleStart(patientIdParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, patientIdParam]);

  const handleStart = async (patientId: string) => {
    if (!facilityId) return;
    setBusy(true);
    setSelectedPatientId(patientId);
    setResult(null);
    const res: any = await dispatch(startPendingConsultation({ facilityId, patientId }));
    setBusy(false);
    if (!res.error) setResult(res.payload.data);
  };

  const handleConfirmPaid = async () => {
    if (!facilityId || !selectedPatientId || !result) return;
    setBusy(true);
    const res: any = await dispatch(
      clearConsultationPayment({ facilityId, patientId: selectedPatientId, consultationId: result.consultationId }),
    );
    setBusy(false);
    if (!res.error) {
      setResult({ ...result, paymentStatus: "cleared" });
      return;
    }
    // 409 CONSULTATION_EXPIRED: the 45-minute pending window lapsed (swept by the backend) before
    // payment was confirmed here. This is not a generic failure — the slot is gone, so send the user
    // back to start a fresh consultation rather than letting them keep retrying a dead record.
    if (res.payload?.code === "CONSULTATION_EXPIRED") {
      setExpired(true);
      return;
    }
  };

  const handleRestart = () => {
    setExpired(false);
    setResult(null);
    setSelectedPatientId(null);
    router.push("/dashboard/consultations/start");
  };

  return (
    <div className="min-h-screen px-4 sm:px-6 py-6 space-y-5" style={{ backgroundColor: ui.page, color: ui.text }}>
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard/consultations"
          className="flex h-10 w-10 items-center justify-center rounded-xl border shrink-0 hover:opacity-80"
          style={{ backgroundColor: ui.card, borderColor: ui.border }}
        >
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight">New consultation</h1>
          <p className="text-xs opacity-60">Select a patient — payment or an existing credit is checked first</p>
        </div>
      </div>

      {!expired && !result && (
        <div className="rounded-2xl border p-4 space-y-3" style={{ backgroundColor: ui.card, borderColor: ui.border }}>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search patient by name or MRN…"
              className="w-full rounded-xl pl-9 pr-3 py-2.5 text-sm border outline-none"
              style={{ backgroundColor: ui.inner, borderColor: ui.border, color: ui.text }}
            />
          </div>
          <div className="space-y-2">
            {list.slice(0, 10).map((p: any) => (
              <button
                key={p._id}
                disabled={busy}
                onClick={() => handleStart(p._id)}
                className="w-full flex items-center justify-between rounded-xl px-4 py-3 text-left border hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: ui.inner, borderColor: ui.border }}
              >
                <span>
                  <span className="text-sm font-semibold">{p.firstName} {p.lastName}</span>
                  <span className="text-[11px] opacity-50 ml-2">MRN {p.mrn}</span>
                </span>
                <Stethoscope size={14} style={{ color: PRIMARY_COLOR }} />
              </button>
            ))}
          </div>
        </div>
      )}

      {expired && (
        <div className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: ui.card, borderColor: ui.border }}>
          <div className="flex items-center gap-2 text-sm font-bold" style={{ color: "#dc2626" }}>
            <AlertTriangle size={16} /> That consultation slot expired
          </div>
          <p className="text-xs opacity-70">
            This pending consultation passed its 45-minute payment window and was automatically removed.
            Please start a new consultation for this patient.
          </p>
          <button
            onClick={handleRestart}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold text-white hover:opacity-90"
            style={{ backgroundColor: PRIMARY_COLOR }}
          >
            Start a new consultation
          </button>
        </div>
      )}

      {!expired && result && result.paymentStatus === "cleared" && (
        <div className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: ui.card, borderColor: ui.border }}>
          <div className="flex items-center gap-2 text-sm font-bold" style={{ color: "#059669" }}>
            <CheckCircle2 size={16} /> {result.usedCredit ? "Existing credit applied" : "Payment cleared"}
          </div>
          <p className="text-xs opacity-70">
            Details unlock now. Fill in the consultation title, complaint and vitals from the queue, then it enters the department queue.
          </p>
          <Link
            href="/dashboard/consultations/queue"
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold text-white hover:opacity-90"
            style={{ backgroundColor: PRIMARY_COLOR }}
          >
            Go to consultation queue
          </Link>
        </div>
      )}

      {!expired && result && result.paymentStatus === "pending" && (
        <div className="rounded-2xl border p-5 space-y-3" style={{ backgroundColor: ui.card, borderColor: ui.border }}>
          <div className="flex items-center gap-2 text-sm font-bold" style={{ color: "#d97706" }}>
            <CreditCard size={16} /> Payment required
          </div>
          <p className="text-xs opacity-70 flex items-center gap-1.5">
            <Clock size={12} /> This pending consultation auto-expires at{" "}
            {result.pendingExpiresAt ? new Date(result.pendingExpiresAt).toLocaleTimeString() : "—"} if unpaid.
          </p>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/billing/invoices"
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold text-white hover:opacity-90"
              style={{ backgroundColor: PRIMARY_COLOR }}
            >
              Collect consultation payment
            </Link>
            <button
              disabled={busy}
              onClick={handleConfirmPaid}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold border hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: ui.inner, borderColor: ui.border }}
            >
              I've collected payment — unlock details
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StartConsultationPage() {
  // useSearchParams needs a Suspense boundary in the App Router
  return (
    <Suspense fallback={null}>
      <StartConsultationInner />
    </Suspense>
  );
}
