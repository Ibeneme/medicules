import type { MetadataRoute } from "next";
import { PUBLIC_ROUTES, absoluteUrl } from "@/constants/site";
import { locales, localizePath } from "@/i18n/config";
import { posts } from "@/components/landing-page/blog/data";
import { getShopSitemap, shopUrl } from "@/lib/shop/seo";

const ROUTES = [
  ...PUBLIC_ROUTES,
  ...posts.map((p) => ({
    path: `/blog/${p.slug}`,
    priority: 0.6,
    changeFrequency: "yearly" as const,
  })),
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // every open pharmacy store and its products
  const shops = (await getShopSitemap()).flatMap((s) => [
    { url: shopUrl(s.slug), lastModified: s.updatedAt, changeFrequency: "daily" as const, priority: 0.7 },
    ...s.products.map((id) => ({ url: shopUrl(s.slug, id), lastModified: s.updatedAt, changeFrequency: "daily" as const, priority: 0.6 })),
  ]);
  return [...shops, ...ROUTES.flatMap((r) =>
    locales.map((locale) => ({
      url: absoluteUrl(localizePath(r.path, locale)),
      changeFrequency: r.changeFrequency,
      priority: r.priority,
      alternates: {
        languages: Object.fromEntries(
          locales.map((l) => [l, absoluteUrl(localizePath(r.path, l))])
        ),
      },
    }))
  )];
}
