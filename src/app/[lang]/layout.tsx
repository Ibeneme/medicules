import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ShopFromPath } from "@/components/shop/ShopFromPath";
import { ThemeProvider } from "@/contexts/theme-context";
import ReduxProvider from "@/components/providers/redux-provider";
import ConditionalLayout from "@/components/main/ConditionalLayout";
import {
  SITE,
  EMAILS,
  absoluteUrl,
  productName,
  ogImages,
} from "@/constants/site";
import { locales, isLocale, localizePath, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getT } from "@/i18n/server";
import { I18nProvider } from "@/i18n/provider";
import { buildAlternates, ogLocales } from "@/i18n/seo";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#000000",
};

type LangParams = Promise<{ lang: string }>;

type LayoutProps = {
  children: React.ReactNode;
  params: LangParams;
};

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: LangParams;
}): Promise<Metadata> {
  const { lang } = await params;

  if (!isLocale(lang)) return {};

  const t = getT(lang);
  const title = `${productName} | ${t(SITE.tagline)}`;
  const description = t(SITE.description);

  return {
    metadataBase: new URL(SITE.url),
    title: { default: title, template: `%s | ${productName}` },
    description,
    applicationName: productName,
    keywords: [
      t("EMR software Nigeria"),
      t("electronic medical records"),
      t("hospital management system"),
      t("clinic management software"),
      t("HMO billing software"),
      t("pharmacy management system"),
      t("lab management system"),
      SITE.name,
    ],
    icons: {
      icon: [{ url: SITE.logo, type: "image/svg+xml" }],
      shortcut: SITE.logo,
      apple: [{ url: SITE.logo }],
    },
    appleWebApp: {
      capable: true,
      title: SITE.name,
      statusBarStyle: "black-translucent",
    },
    authors: [{ name: SITE.name, url: SITE.url }],
    creator: SITE.legalName,
    publisher: SITE.legalName,
    alternates: buildAlternates(lang, "/"),
    openGraph: {
      type: "website",
      siteName: productName,
      url: localizePath("/", lang),
      title,
      description,
      images: ogImages(title),
      ...ogLocales(lang),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ogImages(title).map((i) => i.url),
      ...(SITE.twitterHandle ? { site: SITE.twitterHandle } : {}),
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    formatDetection: { email: false, address: false, telephone: false },
  };
}

function buildJsonLd(lang: Locale) {
  const t = getT(lang);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE.url}/#organization`,
        name: SITE.name,
        legalName: SITE.legalName,
        url: SITE.url,
        logo: absoluteUrl(SITE.logo),
        email: EMAILS.support,
        contactPoint: [
          {
            "@type": "ContactPoint",
            contactType: "sales",
            email: EMAILS.sales,
          },
          {
            "@type": "ContactPoint",
            contactType: "customer support",
            email: EMAILS.support,
          },
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE.url}/#website`,
        url: absoluteUrl(localizePath("/", lang)),
        name: SITE.name,
        description: t(SITE.description),
        inLanguage: lang,
        publisher: { "@id": `${SITE.url}/#organization` },
      },
      {
        "@type": "SoftwareApplication",
        name: SITE.name,
        applicationCategory: "HealthApplication",
        operatingSystem: "Web",
        description: t(SITE.description),
        url: absoluteUrl(localizePath("/", lang)),
        inLanguage: lang,
      },
    ],
  };
}

export default async function LangLayout({ children, params }: LayoutProps) {
  const { lang } = await params;
  // Not a language: on the shop domain this is a store link (shop.medicules.com/<store>), which
  // Vercel sends here instead of to /shop/<store>. Decide per request; anything else is a 404.
  if (!isLocale(lang))
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#efefef]" />}>
        <StoreOrNotFound slug={lang} />
      </Suspense>
    );

  // Double backslash so the output really contains the text \u003c,
  // which stops "</script>" from breaking out of the JSON-LD tag.
  const jsonLd = JSON.stringify(buildJsonLd(lang)).replace(/</g, "\\u003c");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <ReduxProvider>
        <I18nProvider locale={lang} dict={getDictionary(lang)} persist>
          <ThemeProvider>
            {/* Lets the rest of the page prerender if ConditionalLayout
                reads the pathname, cookies, or search params. */}
            <Suspense fallback={null}>
              <ConditionalLayout>{children}</ConditionalLayout>
            </Suspense>
          </ThemeProvider>
        </I18nProvider>
      </ReduxProvider>
    </>
  );
}

const SHOP_HOSTS = (process.env.SHOP_HOSTS ?? "shop.medicules.com,shop.localhost").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);

async function StoreOrNotFound({ slug }: { slug: string }) {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].split(":")[0].trim().toLowerCase();
  if (!SHOP_HOSTS.includes(host) || !/^[a-z0-9-]{2,60}$/.test(slug)) notFound();
  return <ShopFromPath />;
}
