"use client";

import { Suspense } from "react";
import ReduxProvider from "@/components/providers/redux-provider";
import { ThemeProvider } from "@/contexts/theme-context";
import DashboardLayout from "@/components/layouts/dashboard_layout";
import { DashboardI18nProvider } from "@/i18n/dashboard-provider";
import { ToastProvider } from "@/contexts/toast-context";
import { SubscriptionProvider, useSubscription } from "@/contexts/subscription-context";
import PaymentLobbyModal from "@/components/billing/PaymentLobbyModal";
import LifecycleBanner from "@/components/billing/LifecycleBanner";
import AnnouncementBanner from "@/components/billing/AnnouncementBanner";
import LockedOutScreen from "@/components/billing/LockedOutScreen";
import CookieConsentBanner from "@/components/main/CookieConsentBanner";

/**
 * Decides between the normal dashboard tree and the full-screen lockout per the "whenever the
 * user comes in, take them to the payment page... and show nothing else" requirement: once a
 * tenant is 'locked' (read-only window over, unpaid), 'purged' (data actually deleted), or
 * 'suspended' (landlord action), nothing else in the dashboard renders — no sidebar, no nav, no
 * children — just `<LockedOutScreen />`. Everything short of that (trialing, active,
 * grace_period, read_only) renders the dashboard as usual; LifecycleBanner (mounted above this,
 * in SubscriptionProvider) handles the read_only warning.
 */
function LifecycleGate({ children }: { children: React.ReactNode }) {
  const { status } = useSubscription();
  const hardBlocked = status?.status === "locked" || status?.status === "purged" || status?.status === "suspended";
  if (hardBlocked) return <LockedOutScreen />;
  return <>{children}</>;
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ReduxProvider>
      <DashboardI18nProvider>
        <ThemeProvider>
          <ToastProvider>
            {/* Single shared fetch/poll of this tenant's subscription status — the lifecycle
                banner and the /dashboard/subscription page both read it via useSubscription()
                instead of each fetching independently. See contexts/subscription-context.tsx. */}
            <SubscriptionProvider>
              {/* Landlord-published announcements: platform-wide notices (maintenance, policy,
                  incidents), independent of this tenant's own subscription state. Rendered above
                  the shell/header and above the lifecycle banner so platform notices lead. See
                  components/billing/AnnouncementBanner.tsx and
                  modules/landlord/schemas/announcement.schema.ts. */}
              <Suspense fallback={null}>
                <AnnouncementBanner />
              </Suspense>
              {/* Subscription lifecycle banner: shows during READ_ONLY (writes disabled; 14 days
                  if the subscription expired, 3 days if the company never paid — see
                  effectiveReadOnlyDays() in the schema). GRACE_PERIOD is handled too but is
                  effectively dead code now (no more full-access grace window). Once the read-only
                  window ends, LifecycleGate below swaps in <LockedOutScreen /> instead — this
                  banner only ever shows read_only/grace_period, never locked/purged. See
                  modules/billing/schemas/tenant-subscription.schema.ts for the lifecycle states. */}
              <Suspense fallback={null}>
                <LifecycleBanner />
              </Suspense>
              <LifecycleGate>
                <Suspense fallback={null}>
                  <DashboardLayout>{children}</DashboardLayout>
                </Suspense>
              </LifecycleGate>
              {/* Billing Lobby: global modal that reacts to a 402 PAYMENT_REQUIRED from any gated
                  clinical create-action (see lib/billing/paymentGate.ts). Mounted once here so none
                  of the clinical screens need to import it themselves.
                  Wrapped in its own Suspense boundary because it reads useSearchParams() — Next.js
                  16's Cache Components mode blocks prerendering client hooks like this outside of
                  Suspense (NEXT_HTTP_ERROR_FALLBACK / CLIENT_HOOK_DYNAMIC otherwise). */}
              <Suspense fallback={null}>
                <PaymentLobbyModal />
              </Suspense>
              <CookieConsentBanner />
            </SubscriptionProvider>
          </ToastProvider>
        </ThemeProvider>
      </DashboardI18nProvider>
    </ReduxProvider>
  );
}