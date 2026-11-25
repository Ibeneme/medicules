"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { AlertTriangle, Receipt, ShieldAlert } from "lucide-react";
import GuardedLink from "@/components/access/guarded-link";
import { Modal } from "@/components/ui/items";
import { useAccess } from "@/hooks/useAccess";
import { useBilling } from "@/hooks/useBilling";
import { subscribePaymentGate, type PaymentGateEvent } from "@/lib/billing/paymentGate";
import { DEPARTMENT_LABELS } from "@/api/slices/billingSlice";
import { Alert, GhostButton, PrimaryButton, Row, useBillingUI } from "@/components/dashboard/billing/BillingUI";

/**
 * The "Billing Lobby": a global modal that pops up whenever a gated clinical create-action is
 * blocked (HTTP 402 / PAYMENT_REQUIRED) — see lib/billing/paymentGate.ts for how the axios
 * interceptor in api/services.ts routes that event here.
 *
 * Mounted once near the app root (app/dashboard/layout.tsx) so none of the 8 clinical screens need
 * to import it themselves — they just need to not swallow the 402 before the interceptor sees it.
 */
export default function PaymentLobbyModal() {
  const [event, setEvent] = useState<PaymentGateEvent | null>(null);
  const { can } = useAccess();
  const { money } = useBilling();
  const { ui } = useBillingUI();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => subscribePaymentGate((e) => setEvent(e)), []);

  // So "Pay now" can drop staff back exactly where this gate interrupted them — pharmacy, labs,
  // radiology, wherever — once the balance is cleared. The invoice page also shows its own
  // "Back to <record>" links from the invoice's own content, but this is the one that actually
  // matches "where I was", regardless of what the outstanding bill happens to be for.
  const returnTo = `${pathname}${searchParams?.toString() ? `?${searchParams.toString()}` : ""}`;

  const close = () => setEvent(null);
  if (!event) return null;
  const { gate } = event;
  const canCollect = can("billing.collect");
  const hard = gate.mode === "hard";

  return (
    <Modal open={!!event} title="Pay Point clearance needed" onClose={close} ui={ui} maxWidth="max-w-lg" z={10050}>
      <div className="space-y-5">
        <Alert tone={hard ? "danger" : "warning"}>
          {hard ? (
            <>
              This action is <b>blocked</b> until the patient's <b>{DEPARTMENT_LABELS[gate.department] ?? gate.department}</b>{" "}
              balance is cleared.
            </>
          ) : (
            <>
              The patient has an outstanding balance in <b>{DEPARTMENT_LABELS[gate.department] ?? gate.department}</b>. This facility
              allows the action to continue, but it's been flagged for billing follow-up.
            </>
          )}
        </Alert>

        <div className="rounded-2xl p-4" style={{ backgroundColor: ui.inner }}>
          <Row label="Total outstanding" value={money(gate.totalOutstanding, gate.currency)} strong />
        </div>

        {gate.outstanding.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium opacity-55">Unpaid invoices</p>
            {gate.outstanding.map((inv) => (
              <div
                key={inv.invoiceId}
                className="flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-xs"
                style={{ backgroundColor: ui.inner }}
              >
                <Receipt size={14} className="shrink-0 opacity-50" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{inv.invoiceNumber || inv.invoiceId}</p>
                  <p className="opacity-55">{inv.status.replace(/_/g, " ")}</p>
                </div>
                <span className="font-semibold tabular-nums">{money(inv.balance, inv.currency)}</span>
                {canCollect && (
                  <GuardedLink
                    href={`/dashboard/billing/invoices/${inv.invoiceId}?returnTo=${encodeURIComponent(returnTo)}`}
                    onClick={close}
                  >
                    <PrimaryButton>Pay now</PrimaryButton>
                  </GuardedLink>
                )}
              </div>
            ))}
          </div>
        )}

        {!canCollect && (
          <Alert tone="info">
            <div className="flex gap-2">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span>
                You don't have permission to collect payments here. Please direct the patient to the <b>cashier / front desk</b> to
                settle this balance before continuing.
              </span>
            </div>
          </Alert>
        )}

        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] opacity-45">
            <ShieldAlert size={12} /> {hard ? "Hard gate" : "Soft gate — flagged only"}
          </span>
          <GhostButton onClick={close}>Close</GhostButton>
        </div>
      </div>
    </Modal>
  );
}
