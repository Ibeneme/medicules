"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BadgeCheck, Loader2, XCircle } from "lucide-react";
import { useAppDispatch } from "@/api/hooks";
import { useFacilityId } from "@/hooks/useFacilityId";
import { verifySubscription } from "@/api/slices/subscriptionSlice";

/* Paystack redirect target after subscribing — verifies the payment against
   /companies/:id/subscription/verify, then sends the user back to their plan. */

function VerifyInner() {
  const router = useRouter();
  const params = useSearchParams();
  const dispatch = useAppDispatch();
  const { facilityId } = useFacilityId();
  const reference = params?.get("reference") || params?.get("trxref") || "";

  const [state, setState] = useState<"verifying" | "ok" | "error">("verifying");
  const [message, setMessage] = useState("Confirming your payment…");

  useEffect(() => {
    if (!facilityId) return;
    if (!reference) {
      setState("error");
      setMessage("No payment reference was provided.");
      return;
    }
    let active = true;
    (async () => {
      const res = await dispatch(verifySubscription({ facilityId, reference }));
      if (!active) return;
      if (verifySubscription.fulfilled.match(res) && res.payload.activated) {
        setState("ok");
        setMessage("Payment confirmed — your plan is active.");
        setTimeout(() => router.replace("/dashboard/subscription"), 1600);
      } else {
        setState("error");
        setMessage(typeof res.payload === "string" ? res.payload : "We couldn't confirm this payment yet.");
      }
    })();
    return () => {
      active = false;
    };
  }, [facilityId, reference, dispatch, router]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
      {state === "verifying" && <Loader2 size={32} className="animate-spin text-neutral-400" />}
      {state === "ok" && <BadgeCheck size={36} className="text-green-600" />}
      {state === "error" && <XCircle size={36} className="text-red-500" />}
      <p className="text-sm text-neutral-600">{message}</p>
      {state === "error" && (
        <button onClick={() => router.replace("/dashboard/subscription")} className="mt-2 rounded-lg border px-4 py-2 text-sm">
          Back to My Plan
        </button>
      )}
    </div>
  );
}

export default function VerifySubscriptionPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-24"><Loader2 className="animate-spin text-neutral-400" /></div>}>
      <VerifyInner />
    </Suspense>
  );
}
