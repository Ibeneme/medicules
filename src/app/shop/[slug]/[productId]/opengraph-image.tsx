import { getShop } from "@/lib/shop/seo";
import { OG_SIZE, shopOgImage } from "@/lib/shop/og";

export const alt = "Medicine";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string; productId: string }> }) {
  const { slug, productId } = await params;
  const shop = await getShop(slug);
  const p = shop?.products.find((x) => x.id === productId);
  return shopOgImage({
    storeName: shop?.store.name ?? "Pharmacy",
    title: p?.name ?? "Medicine",
    subtitle: p?.description || [p?.form, p?.requiresPrescription ? "Prescription needed" : "No prescription needed"].filter(Boolean).join(" · "),
    badge: p?.category,
    // the share-image font has no ₦ glyph, so spell the currency out
    price: p ? `NGN ${Math.round(p.price).toLocaleString("en-NG")}` : undefined,
    accent: shop?.store.accentColor,
    image: p?.image,
  });
}
