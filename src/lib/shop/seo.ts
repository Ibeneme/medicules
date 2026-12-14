import { cacheLife } from "next/cache";

/* Server-side shop data for SEO (titles, previews, structured data, sitemap).
   Cached for a few minutes so search engines and link previews never hammer the API. */

const API = (process.env.API_URL_INTERNAL || process.env.NEXT_PUBLIC_API_URL || "https://medicules-server.onrender.com").replace(/\/$/, "");
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.NODE_ENV === "production" ? "https://medicules.com" : "http://localhost:3000")).replace(/\/$/, "");
const SITE = SITE_URL;

/** Public base for storefronts: https://shop.medicules.com when set, else <site>/shop. */
export const SHOP_BASE = (process.env.NEXT_PUBLIC_SHOP_URL || `${SITE}/shop`).replace(/\/$/, "");
export const shopUrl = (slug: string, productId?: string) => `${SHOP_BASE}/${slug}${productId ? `/${productId}` : ""}`;

export type SeoStore = {
  name: string;
  tagline?: string;
  about?: string;
  bannerUrl?: string;
  accentColor?: string;
  openingHours?: string;
  phone?: string;
  address?: string;
  contacts?: { emails: string[]; phones: string[]; addresses: string[] };
  delivery?: boolean;
};
export type SeoProduct = {
  id: string;
  name: string;
  genericName: string;
  form?: string;
  strength?: string;
  category?: string;
  price: number;
  available: boolean;
  requiresPrescription: boolean;
  image?: string;
  description?: string;
};

export async function getShop(slug: string): Promise<{ store: SeoStore; products: SeoProduct[] } | null> {
  "use cache";
  cacheLife("minutes");
  if (!/^[a-z0-9-]{2,60}$/i.test(slug)) return null;
  try {
    const r = await fetch(`${API}/store/${encodeURIComponent(slug)}`, { headers: { accept: "application/json" } });
    if (!r.ok) return null;
    const d = await r.json();
    return { store: d.store, products: d.products ?? [] };
  } catch {
    return null;
  }
}

export async function getShopSitemap(): Promise<{ slug: string; updatedAt?: string; products: string[] }[]> {
  "use cache";
  cacheLife("hours");
  try {
    const r = await fetch(`${API}/store/_sitemap`);
    return r.ok ? await r.json() : [];
  } catch {
    return [];
  }
}

export const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;
export const clip = (s: string, n = 158) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Browser-tab icon for a store: the Medicules logo in the store's own colour. */
export function storeIcons(accent?: string) {
  const hex = accent && /^#?[0-9a-fA-F]{6}$/.test(accent) ? accent.replace("#", "") : "";
  const url = hex ? `/brand-icon.svg?c=${hex}` : "/medbrainers-logo.svg";
  return { icon: [{ url, type: "image/svg+xml" }], shortcut: url, apple: [{ url }] };
}
