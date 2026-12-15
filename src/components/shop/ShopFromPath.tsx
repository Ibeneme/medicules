"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ShopView } from "@/components/shop/ShopView";
import { DashboardI18nProvider } from "@/i18n/dashboard-provider";
import CookieConsentBanner from "@/components/main/CookieConsentBanner";

/* Storefront read straight from the address: /<store> or /<store>/<product> on the shop domain.
   On Vercel, shop.medicules.com/<store> lands on the marketing [lang] route, whose page is saved and
   shared by every address, and the server can't tell which domain asked. So the browser decides here. */
const SHOP_HOST = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SHOP_URL || "https://shop.medicules.com").hostname;
  } catch {
    return "shop.medicules.com";
  }
})();

export function ShopFromPath() {
  const [slug, productId] = (usePathname() || "/").split("/").filter(Boolean);
  const [isShop, setIsShop] = useState<boolean | null>(null);
  useEffect(() => {
    const h = window.location.hostname;
    setIsShop(h === SHOP_HOST || h.startsWith("shop."));
  }, []);

  if (isShop === null) return <div className="min-h-screen bg-[#efefef]" />;
  if (!isShop || !slug || !/^[a-z0-9-]{2,60}$/.test(slug))
    return (
      <div className="flex min-h-screen items-center justify-center bg-black text-white">
        <p className="text-sm">
          <span className="mr-4 border-r border-white/30 pr-4 text-2xl font-medium">404</span>This page could not be found.
        </p>
      </div>
    );
  return (
    <DashboardI18nProvider>
      <ShopView slug={slug} productId={productId} />
      <CookieConsentBanner />
    </DashboardI18nProvider>
  );
}
