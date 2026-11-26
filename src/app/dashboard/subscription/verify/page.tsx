"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useTheme } from "@/contexts/theme-context";
import { useSubscription } from "@/contexts/subscription-context";
import { getErrorMessage } from "@/api/services";
import { verifyTenantSubscriptionPayment } from "@/lib/landlord/tenant-subscription-api";

type VerifyState = "checking" | "success" | "failed";

function VerifyContent() {
  const { colors } = useTheme();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refresh } = useSubscription();
  const reference = searchParams?.get("reference") || searchParams?.get("trxref");

  const [state, setState] = useState<VerifyState>("checking");
  const [message, setMessage] = useState<string>("Confirming your payment with Paystack…");

  useEffect(() => {
    if (!reference) {
      setState("failed");
      setMessage("No payment reference was provided.");
      return;
    }
    let cancelled = false;
    verifyTenantSubscriptionPayment(reference)
      .then((result) => {
        if (cancelled) return;
        if (result.status === "success") {
          setState("success");
          setMessage("Payment confirmed. Your subscription is now active.");
          refresh(); // pick up the new plan/period right away across the dashboard
        } else {
          setState("failed");
          setMessage(
            result.status === "failed"
              ? "This payment could not be confirmed. If you were charged, contact support."
              : `Payment status: ${result.status}.`
          );
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setState("failed");
        setMessage(getErrorMessage(err, "Could not verify this payment."));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-24 text-center" style={{ color: colors.text }}>
      {state === "checking" && (
        <>
          <Loader2 className="h-10 w-10 animate-spin opacity-60" />
          <p className="text-sm opacity-70">{message}</p>
        </>
      )}
      {state === "success" && (
        <>
          <CheckCircle2 className="h-12 w-12 text-emerald-500" />
          <h1 className="text-xl font-bold">Payment successful</h1>
          <p className="text-sm opacity-70">{message}</p>
        </>
      )}
      {state === "failed" && (
        <>
          <XCircle className="h-12 w-12 text-rose-500" />
          <h1 className="text-xl font-bold">Payment not confirmed</h1>
          <p className="text-sm opacity-70">{message}</p>
        </>
      )}
      <button
        type="button"
        onClick={() => router.push("/dashboard/subscription")}
        className="mt-4 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
        style={{ backgroundColor: colors.primary }}
      >
        Back to subscription
      </button>
    </div>
  );
}

export default function SubscriptionVerifyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin opacity-60" />
        </div>
      }
    >
      <VerifyContent />
    </Suspense>
  );
}
