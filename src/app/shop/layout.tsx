import { DashboardI18nProvider } from "@/i18n/dashboard-provider";

export default function ShopRootLayout({ children }: { children: React.ReactNode }) {
  return <DashboardI18nProvider>{children}</DashboardI18nProvider>;
}
