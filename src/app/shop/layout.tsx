import { DashboardI18nProvider } from "@/i18n/dashboard-provider";
import CookieConsentBanner from "@/components/main/CookieConsentBanner";

export default function ShopRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardI18nProvider>
      {children}
      <CookieConsentBanner />
    </DashboardI18nProvider>
  );
}
