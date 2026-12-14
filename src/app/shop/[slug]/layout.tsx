import { Suspense } from "react";
import { connection } from "next/server";
import type { Metadata } from "next";
import { clip, getShop, shopUrl, SITE_URL, storeIcons } from "@/lib/shop/seo";

/* SEO + link previews for a pharmacy's storefront. */

type Props = { params: Promise<{ slug: string }>; children: React.ReactNode };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const shop = await getShop(slug);
  if (!shop) return { title: "Store not available", robots: { index: false } };
  const { store, products } = shop;
  const title = `${store.name} — Order medicines online`;
  const cats = [...new Set(products.map((p) => p.category).filter(Boolean))].slice(0, 4).join(", ");
  const description = clip(
    store.tagline || store.about || `Buy genuine medicines from ${store.name}${cats ? `: ${cats}` : ""}. ${store.delivery ? "Home delivery or pickup." : "Order online, pick up in store."} Chat with a pharmacist.`,
  );
  const url = shopUrl(slug);
  return {
    title: { absolute: title },
    description,
    metadataBase: new URL(SITE_URL),
    alternates: { canonical: url },
    icons: storeIcons(store.accentColor),
    keywords: [store.name, "pharmacy", "online pharmacy", "buy medicine", "Nigeria", ...products.slice(0, 8).map((p) => p.genericName)],
    openGraph: { type: "website", url, siteName: store.name, title, description, locale: "en_NG" },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: true, follow: true },
  };
}

export default function ShopLayout({ params, children }: Props) {
  return (
    <>
      <Suspense fallback={null}>
        <ShopJsonLd params={params} />
      </Suspense>
      <Suspense fallback={<div className="min-h-screen bg-[#efefef]" />}>
        {children}
      </Suspense>
    </>
  );
}

/** schema.org Pharmacy data for search engines. */
async function ShopJsonLd({ params }: { params: Promise<{ slug: string }> }) {
  await connection(); // per-request: lets the page metadata stream instead of blocking
  const { slug } = await params;
  const shop = await getShop(slug);
  const s = shop?.store;
  if (!s) return null;
  const ld = {
    "@context": "https://schema.org",
    "@type": "Pharmacy",
    name: s.name,
    url: shopUrl(slug),
    description: s.tagline || s.about,
    image: s.bannerUrl || undefined,
    telephone: s.contacts?.phones?.[0] || s.phone || undefined,
    email: s.contacts?.emails?.[0] || undefined,
    address: (s.contacts?.addresses?.[0] || s.address) ? { "@type": "PostalAddress", streetAddress: s.contacts?.addresses?.[0] || s.address, addressCountry: "NG" } : undefined,
    openingHours: s.openingHours || undefined,
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />;
}
