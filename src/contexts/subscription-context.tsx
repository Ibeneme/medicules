"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  fetchTenantSubscriptionStatus,
  type TenantSubscriptionStatus,
} from "@/lib/landlord/tenant-subscription-api";

/** Re-checks subscription status this often while the dashboard is open (ms). */
const POLL_INTERVAL_MS = 5 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The tenant-lifecycle backend (GET /landlord-public/subscription/status) is not built yet,
 * so polling it just 404s every few minutes. Gate the poll behind this flag: leave it off and
 * the provider stays inert (status null → no banner, no lockout, dashboard renders normally —
 * identical to the old silent-fail behaviour, minus the failing request). Flip it on
 * (NEXT_PUBLIC_TENANT_BILLING_ENABLED=true) once that backend exists.
 */
const TENANT_BILLING_ENABLED = process.env.NEXT_PUBLIC_TENANT_BILLING_ENABLED === "true";

function daysUntil(dateIso?: string): number | null {
  if (!dateIso) return null;
  const ms = new Date(dateIso).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / DAY_MS));
}

interface SubscriptionContextValue {
  /** Null while still loading, or if the status fetch failed. */
  status: TenantSubscriptionStatus | null;
  loading: boolean;
  /** Re-fetches now — call after a plan switch, renewal, or payment verification. */
  refresh: () => void;
  /**
   * Days left until the next thing that matters: the trial/paid period's end while on
   * trial/active, the grace window's end during grace_period, or the read-only window's end
   * during read_only. Null when there's nothing to count down (no subscription, suspended,
   * locked, or purged — "locked" has no further countdown, it's "pay now").
   */
  daysLeft: number | null;
  /** What `daysLeft` is counting down to, for callers that want to label it appropriately. */
  daysLeftLabel: "trial ends" | "renewal due" | "grace ends" | "read-only ends" | null;
}

const SubscriptionContext = createContext<SubscriptionContextValue | undefined>(undefined);

/**
 * Single shared source of this tenant's own subscription status for the whole dashboard —
 * fetches GET /landlord-public/subscription/status once and polls it, instead of every
 * consumer (the lifecycle banner, the billing page, anything else) fetching independently.
 * Mounted once in app/dashboard/layout.tsx, above everything that reads `useSubscription()`.
 */
export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<TenantSubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const cancelledRef = useRef(false);

  const load = useCallback(() => {
    if (!TENANT_BILLING_ENABLED) {
      setLoading(false); // stay inert: no backend to poll yet
      return;
    }
    fetchTenantSubscriptionStatus()
      .then((data) => {
        if (!cancelledRef.current) setStatus(data);
      })
      .catch(() => {
        /* silent — the dashboard still works without subscription context */
      })
      .finally(() => {
        if (!cancelledRef.current) setLoading(false);
      });
  }, []);

  useEffect(() => {
    cancelledRef.current = false;
    load();
    if (!TENANT_BILLING_ENABLED) return; // inert: nothing to poll
    const interval = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      cancelledRef.current = true;
      clearInterval(interval);
    };
  }, [load]);

  const { daysLeft, daysLeftLabel } = useMemo(() => {
    const sub = status?.subscription;
    switch (status?.status) {
      case "trialing":
        return { daysLeft: daysUntil(sub?.expiresAt), daysLeftLabel: "trial ends" as const };
      case "active":
        return { daysLeft: daysUntil(sub?.currentPeriodEnd || sub?.expiresAt), daysLeftLabel: "renewal due" as const };
      case "grace_period":
        return { daysLeft: daysUntil(sub?.graceEndsAt), daysLeftLabel: "grace ends" as const };
      case "read_only":
        return { daysLeft: daysUntil(sub?.readOnlyEndsAt), daysLeftLabel: "read-only ends" as const };
      default:
        return { daysLeft: null, daysLeftLabel: null };
    }
  }, [status]);

  const value = useMemo<SubscriptionContextValue>(
    () => ({ status, loading, refresh: load, daysLeft, daysLeftLabel }),
    [status, loading, load, daysLeft, daysLeftLabel]
  );

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
}

/** Subscription status + days-left countdown, shared across the dashboard. Must be used inside `SubscriptionProvider`. */
export function useSubscription(): SubscriptionContextValue {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error("useSubscription must be used within a SubscriptionProvider");
  return ctx;
}
