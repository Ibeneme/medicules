"use client";

import { use } from "react";
import { ShopView } from "@/components/shop/ShopView";

/* A product's own page: /shop/<store-link>/<product> (or shop.medicules.com/<store-link>/<product>). */
export default function ShopProductPage({ params }: { params: Promise<{ slug: string; productId: string }> }) {
  const { slug, productId } = use(params);
  return <ShopView slug={slug} productId={productId} />;
}
