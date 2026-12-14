import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { clip, getShop, naira, shopUrl, SITE_URL, storeIcons } from "@/lib/shop/seo";

/* SEO + link previews for one product (title, price, availability, Google product data). */

type P = { params: Promise<{ slug: string; productId: string }> };

async function find({ params }: P) {
  const { slug, productId } = await params;
  const shop = await getShop(slug);
  return { slug, productId, shop, p: shop?.products.find((x) => x.id === productId) };
}

export async function generateMetadata(props: P): Promise<Metadata> {
  const { slug, productId, shop, p } = await find(props);
  if (!shop || !p) return { title: "Product not available", robots: { index: false } };
  const title = `${p.name} — ${naira(p.price)} | ${shop.store.name}`;
  const description = clip(
    p.description ||
      `${p.name}${p.form ? ` (${p.form})` : ""} at ${naira(p.price)} from ${shop.store.name}. ${p.available ? "In stock" : "Currently out of stock"}${p.requiresPrescription ? ", prescription needed" : ""}. Order online and chat with a pharmacist.`,
  );
  const url = shopUrl(slug, productId);
  return {
    title: { absolute: title },
    description,
    metadataBase: new URL(SITE_URL),
    alternates: { canonical: url },
    icons: storeIcons(shop.store.accentColor),
    keywords: [p.name, p.genericName, p.category ?? "", "buy online", shop.store.name, "Nigeria"].filter(Boolean),
    openGraph: { type: "website", url, siteName: shop.store.name, title, description, locale: "en_NG" },
    twitter: { card: "summary_large_image", title, description },
    other: { "product:price:amount": String(p.price), "product:price:currency": "NGN", "product:availability": p.available ? "in stock" : "out of stock" },
  };
}

export default function ProductLayout(props: P & { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <ProductJsonLd params={props.params} />
      </Suspense>
      <Suspense fallback={<div className="min-h-screen bg-[#efefef]" />}>
        {props.children}
      </Suspense>
    </>
  );
}

/** schema.org Product + Offer data (price, availability) for Google Shopping results. */
async function ProductJsonLd(props: P) {
  await connection(); // per-request: lets the page metadata stream instead of blocking
  const { slug, productId, shop, p } = await find(props);
  if (!shop || !p) return null;
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description || `${p.name} from ${shop.store.name}`,
    category: p.category,
    image: p.image ? [p.image] : [`${shopUrl(slug, productId)}/opengraph-image`],
    brand: { "@type": "Brand", name: p.genericName },
    offers: {
      "@type": "Offer",
      url: shopUrl(slug, productId),
      priceCurrency: "NGN",
      price: p.price,
      availability: p.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: { "@type": "Pharmacy", name: shop.store.name },
    },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />;
}
