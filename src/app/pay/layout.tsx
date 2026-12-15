import type { Metadata } from "next";
import { DashboardI18nProvider } from "@/i18n/dashboard-provider";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function PayLayout({ children }: { children: React.ReactNode }) {
  return <DashboardI18nProvider>{children}</DashboardI18nProvider>;
}
