"use client";

import { Suspense } from "react";
import ReduxProvider from "@/components/providers/redux-provider";
import { ThemeProvider } from "@/contexts/theme-context";
import DashboardLayout from "@/components/layouts/dashboard_layout";
import { DashboardI18nProvider } from "@/i18n/dashboard-provider";
import { ToastProvider } from "@/contexts/toast-context";
import PaymentLobbyModal from "@/components/billing/PaymentLobbyModal";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ReduxProvider>
      <DashboardI18nProvider>
        <ThemeProvider>
          <ToastProvider>
            <Suspense fallback={null}>
              <DashboardLayout>{children}</DashboardLayout>
            </Suspense>
            {/* Billing Lobby: global modal that reacts to a 402 PAYMENT_REQUIRED from any gated
                clinical create-action (see lib/billing/paymentGate.ts). Mounted once here so none
                of the clinical screens need to import it themselves.
                Wrapped in its own Suspense boundary because it reads useSearchParams() — Next.js
                16's Cache Components mode blocks prerendering client hooks like this outside of
                Suspense (NEXT_HTTP_ERROR_FALLBACK / CLIENT_HOOK_DYNAMIC otherwise). */}
            <Suspense fallback={null}>
              <PaymentLobbyModal />
            </Suspense>
          </ToastProvider>
        </ThemeProvider>
      </DashboardI18nProvider>
    </ReduxProvider>
  );
}