"use client";

import { usePathname } from "next/navigation";
import { ShopView } from "@/components/shop/ShopView";

/* Storefront read straight from the address: /<store> or /<store>/<product> on the shop domain.
   Used when the shop domain's request lands on the marketing [lang] route (see app/[lang]/layout.tsx). */
export function ShopFromPath() {
  const [slug, productId] = (usePathname() || "/").split("/").filter(Boolean);
  return <ShopView slug={slug} productId={productId} />;
}
