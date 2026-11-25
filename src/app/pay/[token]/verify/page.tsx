"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, Loader2, Wallet, XCircle } from "lucide-react";
import api from "@/api/services";
import { formatMoney } from "@/constants/currencies";

/**
 * Paystack redirects the patient's browser back HERE after checkout — this is the fix for the
 * "stuck on the Paystack checkout page" bug: the server's public callback URL
 * (payment.service.ts#publicCallbackUrl) now points at this page instead of a dashboard route
 * that required a staff login.
 *
 * Same shape as the server accepts for a reference (billing.public.routes.ts), and the same
 * poll-until-settled pattern as the authenticated verify page, just talking to the public endpoint
 * and needing no login of any kind.
 */
const REFERENCE_RE = /^[A-Za-z0-9._=-]{8,100}$/;
const MAX_POLLS = 6;
const POLL_MS = 4000;

interface InvoiceSummaryLite {
  id: string;
  invoiceNumber?: string;
  status: string;
  total: number;
  amountPaid: number;
  balance: number;
  overpaid: boolean;
}
interface VerifyResult {
  reference: string;
  transactionId: string;
  status: "success" | "failed" | "pending";
  invoice: InvoiceSummaryLite | null;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-4 py-10 text-white">
      <div className="w-full max-w-sm rounded-[28px] border border-white/10 bg-white/[0.04] p-6 shadow-2xl">
        {children}
      </div>
    </main>
  );
}

function VerifyInner() {
  const params = useParams<{ token: string }>();
  const token = String(params?.token ?? "");
  const search = useSearchParams();
  // Paystack appends both ?reference= and ?trxref= to the callback URL
  const reference = (search.get("reference") || search.get("trxref") || "").trim();

  const [result, setResult] = useState<VerifyResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [polls, setPolls] = useState(0);
  const [failed, setFailed] = useState(false);
  const started = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const check = useCallback(async () => {
    setChecking(true);
    try {
      const res = await api.get(`/public/billing/pay/${encodeURIComponent(token)}/verify/${encodeURIComponent(reference)}`);
      const r: VerifyResult = res.data.data;
      setFailed(false);
      setResult(r);
      return r;
    } catch {
      setFailed(true);
      return null;
    } finally {
      setChecking(false);
    }
  }, [token, reference]);

  const invalid = !token || !reference || !REFERENCE_RE.test(reference);

  useEffect(() => {
    if (invalid || started.current) return;
    started.current = true; // React StrictMode runs effects twice in development
    let cancelled = false;

    (async () => {
      for (let i = 0; i < MAX_POLLS && !cancelled; i++) {
        setPolls(i + 1);
        const r = await check();
        if (!r || r.status !== "pending") return; // success/failed = final; an error stops polling too
        await new Promise<void>((res) => {
          timer.current = setTimeout(res, POLL_MS);
        });
      }
    })();

    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [invalid, check]);

  const recheck = async () => {
    started.current = true;
    setPolls(0);
    await check();
  };

  const cur = undefined; // invoice summary has no currency field — formatMoney falls back to NGN gracefully

  return (
    <Shell>
      {invalid ? (
        <div className="space-y-3 py-6 text-center">
          <XCircle size={40} className="mx-auto text-red-500" />
          <p className="text-lg font-semibold">No payment to check</p>
          <p className="text-xs text-white/50">This page needs a payment reference. Open it from the link Paystack sends you back to.</p>
        </div>
      ) : result?.status === "success" ? (
        <div className="space-y-3 py-6 text-center">
          <CheckCircle2 size={44} className="mx-auto text-green-500" />
          <p className="text-xl font-semibold">Payment received</p>
          {result.invoice && (
            <p className="text-sm text-white/60">
              {result.invoice.invoiceNumber} · paid {formatMoney(result.invoice.amountPaid, cur)} of {formatMoney(result.invoice.total, cur)}
              {result.invoice.balance > 0 ? ` · ${formatMoney(result.invoice.balance, cur)} still due` : " · fully paid"}
            </p>
          )}
          <p className="pt-1 text-[11px] text-white/30">You can close this page.</p>
        </div>
      ) : result?.status === "failed" ? (
        <div className="space-y-3 py-6 text-center">
          <XCircle size={44} className="mx-auto text-red-500" />
          <p className="text-xl font-semibold">Payment didn't go through</p>
          <p className="text-xs text-white/50">No money was recorded against this bill. Scan the QR code again to try once more.</p>
        </div>
      ) : failed && !result ? (
        <div className="space-y-3 py-6 text-center">
          <XCircle size={40} className="mx-auto text-amber-500" />
          <p className="text-lg font-semibold">Couldn't confirm this payment yet</p>
          <p className="mx-auto max-w-sm text-xs text-white/50">
            If you were charged, this will update automatically shortly — or try checking again below.
          </p>
          <button
            type="button"
            onClick={recheck}
            disabled={checking}
            className="mx-auto mt-2 flex items-center gap-2 rounded-2xl bg-[var(--brand-primary,#29AB29)] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            Check again
          </button>
        </div>
      ) : (
        <div className="space-y-3 py-6 text-center">
          {checking || polls <= MAX_POLLS ? (
            <Loader2 size={40} className="mx-auto animate-spin text-white/50" />
          ) : (
            <Clock size={40} className="mx-auto text-white/50" />
          )}
          <p className="text-lg font-semibold">{result ? "Still processing…" : "Checking your payment…"}</p>
          <p className="text-xs text-white/40">Please don't close this page.</p>
          {result && polls >= MAX_POLLS && !checking && (
            <>
              <p className="rounded-xl bg-blue-500/10 px-3 py-2.5 text-[11px] leading-relaxed text-blue-300">
                Paystack hasn't confirmed it yet. Bank transfers can take a few minutes — this updates on its own once it's confirmed.
              </p>
              <button
                type="button"
                onClick={recheck}
                disabled={checking}
                className="mx-auto mt-1 flex items-center gap-2 rounded-2xl bg-[var(--brand-primary,#29AB29)] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Wallet size={14} /> Check again
              </button>
            </>
          )}
        </div>
      )}
      {reference && !invalid && (
        <p className="pt-3 text-center font-mono text-[10px] text-white/30">Reference: {reference}</p>
      )}
    </Shell>
  );
}

export default function PublicVerifyPage() {
  return (
    <Suspense fallback={null}>
      <VerifyInner />
    </Suspense>
  );
}
