"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, Lock, X } from "lucide-react";
import { useTheme } from "@/contexts/theme-context";
import { useSubscription } from "@/contexts/subscription-context";

function daysUntil(dateIso?: string): number | null {
  if (!dateIso) return null;
  const ms = new Date(dateIso).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

/**
 * Persistent lifecycle banner for READ_ONLY: an urgent "writes disabled, here's your window"
 * notice, worded differently depending on whether this is a 14-day expired-subscription window
 * (hasEverPaid) or a 3-day never-paid window. GRACE_PERIOD handling is kept here for back-compat
 * but is effectively dead code now (the backend no longer grants a full-access grace window —
 * see effectiveGraceDays() in tenant-subscription.schema.ts). Once the read-only window ends the
 * tenant moves to LOCKED, which this banner does NOT handle — see LockedOutScreen.tsx, which
 * takes over the whole dashboard (no sidebar, nav, or banner — just the payment page) at that
 * point. Reads the shared `useSubscription()` status (see contexts/subscription-context.tsx)
 * rather than fetching its own copy, so it upgrades/clears itself the moment that shared status
 * changes, without a page reload and without a second poll running alongside the billing page's.
 *
 * Mounted once in app/dashboard/layout.tsx, inside SubscriptionProvider.
 */
export default function LifecycleBanner() {
  const { colors } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const { status } = useSubscription();
  const [dismissed, setDismissed] = useState(false);

  // Re-show the banner whenever the lifecycle status changes (e.g. grace_period -> read_only).
  useEffect(() => {
    setDismissed(false);
  }, [status?.status]);

  if (!status) return null;
  if (pathname?.startsWith("/dashboard/subscription")) return null; // already on the renewal page
  if (status.status !== "grace_period" && status.status !== "read_only") return null;
  if (dismissed && status.status === "grace_period") return null; // the read_only banner can't be dismissed

  const isReadOnly = status.status === "read_only";
  const graceDays = daysUntil(status.subscription?.graceEndsAt);
  const readOnlyDays = daysUntil(status.subscription?.readOnlyEndsAt);
  const hasEverPaid = !!status.subscription?.hasEverPaid;
  const readOnlyWindowDays = hasEverPaid ? 14 : 3;

  return (
    <div
      className="sticky top-0 z-[9000] flex w-full items-center justify-center gap-3 px-4 py-2.5 text-center text-xs font-medium sm:text-sm"
      style={{
        backgroundColor: isReadOnly ? "#ef4444" : "#f59e0b",
        color: "#ffffff",
      }}
    >
      {isReadOnly ? <Lock size={14} className="shrink-0" /> : <AlertTriangle size={14} className="shrink-0" />}
      <span>
        {isReadOnly ? (
          <>
            <b>Read-only mode{hasEverPaid ? " — subscription expired" : " — free trial ended"}.</b>{" "}
            You can view and export your records, but can&apos;t create, edit, or add anything. This
            is a {readOnlyWindowDays}-day read-only window{hasEverPaid ? " because your subscription expired" : ""}
            {readOnlyDays !== null && (
              <>
                {" "}
                — {readOnlyDays} day{readOnlyDays === 1 ? "" : "s"} left before you&apos;re locked out
                and taken to the payment page.
              </>
            )}
          </>
        ) : (
          <>
            <b>Your subscription has lapsed.</b> You still have full access,
            {graceDays !== null && <> for {graceDays} more day{graceDays === 1 ? "" : "s"},</>} but please renew soon.
          </>
        )}
      </span>
      <button
        type="button"
        onClick={() => router.push("/dashboard/subscription")}
        className="shrink-0 rounded-full bg-white/20 px-3 py-1 font-semibold hover:bg-white/30"
      >
        Renew now
      </button>
      {!isReadOnly && (
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss"
          className="shrink-0 rounded-full p-1 hover:bg-white/20"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
