"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Wallet,
  XCircle,
} from "lucide-react";
import api from "@/api/services";
import { formatMoney } from "@/constants/currencies";

/**
 * Fully PUBLIC "scan to pay" page — no login, no app, no dashboard layout. A patient reaches this by
 * scanning the QR code a staff member generated on the invoice (see PayLinkPanel.tsx) or by following
 * the link in an SMS/email. It talks only to /public/billing/pay/:token (billing.public.routes.ts on
 * the server), never to any authenticated endpoint — so it works with no Authorization header at all.
 *
 * This route is a sibling of /dashboard and /[lang] at the app root, so it is NOT wrapped by the
 * dashboard layout (no ReduxProvider/ThemeProvider needed, and no risk of hitting a login redirect).
 */

interface ResolveView {
  invoiceNumber?: string;
  facilityName: string;
  patientFirstName?: string;
  departments: string[];
  currency: string;
  total: number;
  amountPaid: number;
  balance: number;
  status: "draft" | "issued" | "partially_paid" | "paid" | "void";
  payable: boolean;
  linkExpired: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-4 py-10 text-white">
      <div className="w-full max-w-sm rounded-[28px] border border-white/10 bg-white/[0.04] p-6 shadow-2xl">
        {children}
      </div>
    </main>
  );
}

function Center({
  icon: Icon,
  tone,
  title,
  hint,
}: {
  icon: any;
  tone: string;
  title: string;
  hint?: string;
}) {
  return (
    <div className="space-y-3 py-6 text-center">
      <Icon size={44} className="mx-auto" style={{ color: tone }} />
      <p className="text-lg font-semibold">{title}</p>
      {hint && <p className="text-xs leading-relaxed text-white/50">{hint}</p>}
    </div>
  );
}

function PublicPayContent() {
  const params = useParams<{ token: string }>();
  const token = String(params?.token ?? "");

  const [view, setView] = useState<ResolveView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.get(
        `/public/billing/pay/${encodeURIComponent(token)}`,
      );
      setView(res.data.data);
    } catch (e: any) {
      setView(null);
      setLoadError(
        e?.response?.data?.message ||
          "This payment link isn't working. Double-check the QR code or ask the front desk for a new one.",
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      load();
    } else {
      setLoading(false);
    }
  }, [token, load]);

  const pay = async () => {
    if (!EMAIL_RE.test(email.trim())) return;
    setStarting(true);
    setStartError(null);
    try {
      const res = await api.post(
        `/public/billing/pay/${encodeURIComponent(token)}/initialize`,
        { email: email.trim() },
      );
      const authorizationUrl = res.data?.data?.authorizationUrl;
      if (authorizationUrl) {
        window.location.href = authorizationUrl; // hand off to Paystack's own checkout
      } else {
        setStartError("Could not start the payment. Please try again.");
        setStarting(false);
      }
    } catch (e: any) {
      setStartError(
        e?.response?.data?.message ||
          "Could not start the payment. Please try again.",
      );
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <Shell>
        <Center icon={Loader2} tone="#ffffff80" title="Loading your bill…" />
      </Shell>
    );
  }

  if (!view) {
    return (
      <Shell>
        <Center
          icon={XCircle}
          tone="#ef4444"
          title="Link not found"
          hint={loadError ?? undefined}
        />
      </Shell>
    );
  }

  const cur = view.currency;

  return (
    <Shell>
      <div className="mb-5 flex items-center gap-2 text-xs text-white/50">
        <Building2 size={14} />
        <span className="truncate">{view.facilityName}</span>
      </div>

      {view.status === "void" ? (
        <Center
          icon={XCircle}
          tone="#ef4444"
          title="This bill was cancelled"
          hint="There's nothing to pay here. If you think this is a mistake, please check with the front desk."
        />
      ) : view.status === "paid" ? (
        <Center
          icon={CheckCircle2}
          tone="#22c55e"
          title="Already fully paid"
          hint={`${view.invoiceNumber ? `${view.invoiceNumber} · ` : ""}${formatMoney(view.amountPaid, cur)} paid in full.`}
        />
      ) : view.linkExpired ? (
        <Center
          icon={AlertTriangle}
          tone="#f59e0b"
          title="This link has expired"
          hint="Ask the front desk for a new QR code to finish payment."
        />
      ) : !view.payable ? (
        <Center
          icon={AlertTriangle}
          tone="#f59e0b"
          title="This bill can't be paid right now"
          hint="Please check with the front desk."
        />
      ) : (
        <div className="space-y-5">
          <div className="text-center">
            <p className="text-xs text-white/50">
              {view.patientFirstName ? `Hi ${view.patientFirstName} — ` : ""}
              {view.invoiceNumber
                ? `invoice ${view.invoiceNumber}`
                : "your bill"}
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums">
              {formatMoney(view.balance, cur)}
            </p>
            <p className="mt-1 text-[11px] text-white/40">
              {view.amountPaid > 0
                ? `${formatMoney(view.amountPaid, cur)} already paid of ${formatMoney(view.total, cur)}`
                : "amount due"}
            </p>
            {view.departments.length > 0 && (
              <p className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                {view.departments.map((d) => (
                  <span
                    key={d}
                    className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] capitalize text-white/70"
                  >
                    {d.replace(/_/g, " ")}
                  </span>
                ))}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-medium text-white/50">
              Email (for your receipt)
            </label>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={starting}
              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm outline-none placeholder:text-white/30 focus:border-[var(--brand-primary,#29AB29)]"
            />
          </div>

          {startError && (
            <p className="rounded-xl bg-red-500/10 px-3 py-2.5 text-[11px] leading-relaxed text-red-400">
              {startError}
            </p>
          )}

          <button
            type="button"
            onClick={pay}
            disabled={starting || !EMAIL_RE.test(email.trim())}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand-primary,#29AB29)] px-5 py-3.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-40"
          >
            {starting ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Wallet size={16} />
            )}
            {starting ? "Starting payment…" : "Pay with Paystack"}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-center text-[10px] text-white/30">
            <ShieldCheck size={12} /> You'll be taken to Paystack's secure
            checkout to finish paying.
          </p>
        </div>
      )}
    </Shell>
  );
}

export default function PublicPayPage() {
  return (
    <Suspense
      fallback={
        <Shell>
          <Center icon={Loader2} tone="#ffffff80" title="Loading your bill…" />
        </Shell>
      }
    >
      <PublicPayContent />
    </Suspense>
  );
}
