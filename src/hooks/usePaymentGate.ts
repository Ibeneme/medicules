"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { subscribePaymentGate, type PaymentGateEvent } from "@/lib/billing/paymentGate";
import type { BillingDepartment } from "@/api/slices/billingSlice";

/**
 * Lets one of the 8 clinical create-screens know whether its most recent submit was blocked by the
 * Billing Lobby (HTTP 402 / PAYMENT_REQUIRED), without each screen talking to the emitter directly.
 *
 * The actual lobby UI lives in `<PaymentLobbyModal />` (mounted once near the app root) — this hook
 * is for the screen itself, e.g. to avoid ALSO showing its own generic "something went wrong" toast
 * for this specific, already-explained case, or to offer its own inline "billing clearance needed"
 * notice instead of (or in addition to) the modal.
 *
 * Auto-retry note: wiring a true "retry the original submit after the patient pays" is left as a
 * manual resubmit by design — see `registerRetry` below for the (optional, best-effort) exception.
 */
export function usePaymentGate(department?: BillingDepartment) {
  const [lastGate, setLastGate] = useState<PaymentGateEvent | null>(null);
  // optional: a screen can register "how to redo my last submit" — if the Billing Lobby modal is
  // closed after the staff member says a payment went through, it calls this once, then clears it.
  // Kept best-effort/opt-in: most screens don't call `registerRetry`, and that's fine — the user can
  // just resubmit the form by hand once they're clear.
  const retryRef = useRef<(() => void) | null>(null);

  useEffect(
    () =>
      subscribePaymentGate((event) => {
        if (department && event.gate.department !== department) return;
        setLastGate(event);
      }),
    [department],
  );

  const clear = useCallback(() => setLastGate(null), []);
  const registerRetry = useCallback((fn: (() => void) | null) => {
    retryRef.current = fn;
  }, []);

  return {
    /** was the screen's own submit (matching `department`, if given) just blocked? */
    blocked: !!lastGate,
    gate: lastGate?.gate ?? null,
    requestUrl: lastGate?.requestUrl,
    clear,
    registerRetry,
  };
}

export default usePaymentGate;
