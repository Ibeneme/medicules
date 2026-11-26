"use client";

import { Ban, Lock, ShieldAlert } from "lucide-react";
import { useTheme } from "@/contexts/theme-context";
import { useSubscription } from "@/contexts/subscription-context";
import SubscriptionPage from "@/app/dashboard/subscription/page";

/**
 * Full-screen takeover for a tenant whose read-only window has ended and is still unpaid
 * ("locked"), whose data has actually been purged ("purged"), or whose account has been
 * landlord-suspended ("suspended"). Per the "whenever the user comes in, take them to the
 * payment page... and show nothing else" requirement: this renders INSTEAD of the normal
 * sidebar/nav/`DashboardLayout` — not alongside it — so there is no way to reach any other
 * screen while locked out. The actual plan picker / Subscribe flow is the real
 * `/dashboard/subscription` page component, reused here (not duplicated) so "the payment page"
 * is one single implementation whether you're navigated there normally or hard-gated here.
 *
 * Mounted in app/dashboard/layout.tsx, wrapping `<DashboardLayout>{children}</DashboardLayout>` —
 * see `LifecycleGate` there for the branch that decides whether this or the normal tree renders.
 */
export default function LockedOutScreen() {
  const { colors } = useTheme();
  const { status } = useSubscription();

  const isPurged = status?.status === "purged";
  const isSuspended = status?.status === "suspended";

  const banner = isSuspended
    ? {
        icon: ShieldAlert,
        color: "#dc2626",
        title: "This account has been suspended",
        body: "Your facility's access to Medicules has been suspended by the platform. Please contact support to find out why and how to restore access.",
        showPlans: false,
      }
    : isPurged
      ? {
          icon: Ban,
          color: "#dc2626",
          title: "This account's data has been removed",
          body: "Your facility's operational data was permanently deleted after an extended unpaid period. This can't be undone — please contact support if you believe this is a mistake.",
          showPlans: false,
        }
      : {
          icon: Lock,
          color: "#dc2626",
          title: "Subscribe to continue using Medicules",
          body: "Your read-only period has ended. Nothing else in Medicules is available until you subscribe to a plan — pick one below to get back to full access right away.",
          showPlans: true,
        };

  const Icon = banner.icon;

  return (
    <div className="min-h-screen w-full" style={{ backgroundColor: colors.bg, color: colors.text }}>
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-3 px-4 pt-12 text-center sm:pt-16">
        <div
          className="flex h-14 w-14 items-center justify-center rounded-full"
          style={{ backgroundColor: "rgba(239,68,68,0.14)" }}
        >
          <Icon size={26} color={banner.color} />
        </div>
        <h1 className="text-xl font-bold sm:text-2xl">{banner.title}</h1>
        <p className="max-w-xl text-sm opacity-70 sm:text-base">{banner.body}</p>
      </div>

      {banner.showPlans && (
        <div className="mt-4">
          <SubscriptionPage />
        </div>
      )}
    </div>
  );
}
