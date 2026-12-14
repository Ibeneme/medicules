import { getShop } from "@/lib/shop/seo";
import { OG_SIZE, shopOgImage } from "@/lib/shop/og";

export const alt = "Online pharmacy";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await getShop(slug);
  const s = shop?.store;
  return shopOgImage({
    storeName: s?.name ?? "Pharmacy",
    title: "Shop medicines online",
    subtitle: s?.tagline || s?.about || "Genuine medicines. Chat with a pharmacist.",
    badge: shop ? `${shop.products.length} products${s?.delivery ? " · Delivery" : ""}` : undefined,
    accent: s?.accentColor,
    image: s?.bannerUrl,
  });
}
