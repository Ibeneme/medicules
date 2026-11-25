"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  FlaskConical,
  Loader2,
  Pill as PillIcon,
  Receipt,
  Scan,
  ShoppingCart,
  Stethoscope,
} from "lucide-react";
import GuardedLink from "@/components/access/guarded-link";
import { useAppDispatch } from "@/api/hooks";
import { useAccess } from "@/hooks/useAccess";
import { useBilling } from "@/hooks/useBilling";
import {
  fetchInvoices,
  DEPARTMENT_LABELS,
  type BillingDepartment,
  type BillingInvoice,
} from "@/api/slices/billingSlice";
import { fetchCartContext, type CartContext } from "@/api/slices/cartsSlice";
import {
  Alert,
  Pill,
  PrimaryButton,
  useBillingUI,
} from "@/components/dashboard/billing/BillingUI";

/**
 * "Where payment is expected" for a patient, surfaced right on the consultations patient list —
 * so a front-desk/clinical user isn't left to guess which cart/invoice to open next. Built on top
 * of the existing billing ledger (GET /invoices?patientId=&status=issued,partially_paid) and the
 * CARTS-AND-TEMPLATES cart-context endpoint (recent consultation's not-yet-actioned recommendations).
 * Does not duplicate any pricing/fulfillment logic — it only links out to the real flows.
 */

const DEPT_CART_HREF: Partial<Record<BillingDepartment, string>> = {
  pharmacy: "/dashboard/pharmacy/cart",
  laboratory: "/dashboard/labs/cart",
  radiology: "/dashboard/radiology/cart",
};

function deptIcon(dept: BillingDepartment) {
  if (dept === "pharmacy") return <PillIcon size={13} />;
  if (dept === "laboratory") return <FlaskConical size={13} />;
  if (dept === "radiology") return <Scan size={13} />;
  return <Receipt size={13} />;
}

export function PatientPaymentPanel({ patientId }: { patientId: string }) {
  const dispatch = useAppDispatch();
  const { facilityId, money } = useBilling();
  const { can } = useAccess();
  const { ui } = useBillingUI();

  const canViewBilling = can("billing.view");

  const [invoices, setInvoices] = useState<BillingInvoice[] | null>(null);
  const [cartContext, setCartContext] = useState<CartContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!facilityId || !patientId) return;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const tasks: Array<Promise<unknown>> = [
          dispatch(fetchCartContext({ facilityId, patientId })).unwrap(),
        ];
        if (canViewBilling) {
          tasks.push(
            dispatch(
              fetchInvoices({
                facilityId,
                patientId,
                page: 1,
                limit: 50,
              }),
            ).unwrap(),
          );
        }
        const results = await Promise.all(tasks);
        if (cancelled) return;
        const ctxRes: any = results[0];
        setCartContext(ctxRes?.data ?? null);
        if (canViewBilling) {
          const invRes: any = results[1];
          const items: BillingInvoice[] = invRes?.data?.items ?? [];
          setInvoices(
            items.filter(
              (i) => i.status === "issued" || i.status === "partially_paid",
            ),
          );
        } else {
          setInvoices(null);
        }
      } catch (e) {
        if (!cancelled)
          setError(
            typeof e === "string"
              ? e
              : "Could not load this patient's payment status",
          );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, patientId, canViewBilling]);

  // Group outstanding invoice balances by department (a single invoice can carry several lines/departments)
  const byDepartment = useMemo(() => {
    const map = new Map<
      BillingDepartment,
      { balance: number; currency: string; invoiceIds: Set<string> }
    >();
    for (const inv of invoices || []) {
      const depts = new Set((inv.lines || []).map((l) => l.department));
      // Split the invoice balance proportionally isn't meaningful here — surface the whole invoice
      // balance under every department it touches so nothing is silently hidden; the invoice link
      // itself shows the real total.
      for (const d of depts) {
        const row = map.get(d) || {
          balance: 0,
          currency: inv.currency,
          invoiceIds: new Set<string>(),
        };
        if (!row.invoiceIds.has(inv._id)) {
          row.balance += inv.balance;
          row.invoiceIds.add(inv._id);
        }
        map.set(d, row);
      }
    }
    return map;
  }, [invoices]);

  const pendingDrugs =
    cartContext?.recentConsultation?.recommendedDrugs?.length ?? 0;
  const pendingTests = (
    cartContext?.recentConsultation?.recommendedTests || []
  ).filter((t: any) => !t.status || t.status === "recommended").length;

  if (loading) {
    return (
      <div className="flex items-center gap-2 px-4 py-4 text-xs opacity-60">
        <Loader2 size={14} className="animate-spin" /> Loading payment status…
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-4 py-3">
        <Alert tone="danger">{error}</Alert>
      </div>
    );
  }

  const hasOutstanding = byDepartment.size > 0;
  const hasPendingClinical = pendingDrugs > 0 || pendingTests > 0;

  return (
    <div
      className="px-3 sm:px-4 py-4 space-y-3"
      style={{ backgroundColor: ui.inner }}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wide opacity-50">
        Where payment is expected
      </p>

      {!canViewBilling && (
        <Alert tone="info">
          You don't have permission to view invoice balances here — outstanding
          bills (if any) must be checked at the Pay Point.
        </Alert>
      )}

      {canViewBilling && !hasOutstanding && !hasPendingClinical && (
        <p className="text-xs opacity-60">
          No outstanding balances and nothing pending from the last
          consultation.
        </p>
      )}

      {Array.from(byDepartment.entries()).map(([dept, row]) => {
        const firstInvoiceId = Array.from(row.invoiceIds)[0];
        return (
          <div
            key={dept}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 border"
            style={{ backgroundColor: ui.card, borderColor: ui.border }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-xl shrink-0"
                style={{ backgroundColor: ui.inner }}
              >
                {deptIcon(dept)}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">
                  {DEPARTMENT_LABELS[dept] ?? dept}
                </p>
                <p className="text-[11px] opacity-55">
                  {row.invoiceIds.size} unpaid invoice
                  {row.invoiceIds.size > 1 ? "s" : ""}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-bold tabular-nums">
                {money(row.balance, row.currency)}
              </span>
              <GuardedLink
                href={`/dashboard/billing/invoices/${firstInvoiceId}`}
              >
                <PrimaryButton>Pay now</PrimaryButton>
              </GuardedLink>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default PatientPaymentPanel;
