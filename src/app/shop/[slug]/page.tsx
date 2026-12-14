"use client";

import { use } from "react";
import { ShopView } from "@/components/shop/ShopView";

/* Public pharmacy storefront: /shop/<store-link> (or shop.medicules.com/<store-link>). */
export default function ShopPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  return <ShopView slug={slug} />;
}
