import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // With this on, Next.js refuses to let generateMetadata() read `params`
  // (your [lang] layout and every page's pageMetadata() do). Turning it
  // off removes the "Blocking Route" error. Everything else is unchanged.
  partialPrefetching: false,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Storefront domain: shop.medicules.com/<store>[/<product>] → /shop/<store>[/<product>].
  // proxy.ts does the same rewrite, but on Vercel a proxy rewrite into these partly prerendered
  // pages was ignored and the marketing [lang] page answered with a 404. Rewrites declared here
  // run in Vercel's own routing, before any page is chosen.
  async rewrites() {
    const hosts = (process.env.SHOP_HOSTS ?? "shop.medicules.com,shop.localhost").split(",").map((h) => h.trim()).filter(Boolean);
    const store = ":store((?!shop(?![a-z0-9-]))[a-z0-9-]{2,60})"; // never the word "shop" itself
    return {
      beforeFiles: hosts.flatMap((host) => [
        { source: "/", has: [{ type: "host" as const, value: host }], destination: "/shop" },
        { source: `/${store}`, has: [{ type: "host" as const, value: host }], destination: "/shop/:store" },
        { source: `/${store}/:rest((?!_next)[a-zA-Z0-9_-]{1,64})`, has: [{ type: "host" as const, value: host }], destination: "/shop/:store/:rest" },
        { source: `/${store}/:rest([a-zA-Z0-9_-]{1,64})/opengraph-image`, has: [{ type: "host" as const, value: host }], destination: "/shop/:store/:rest/opengraph-image" },
      ]),
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'self' https://www.boringthinkers.com https://boringthinkers.com http://localhost:5173",
          },
        ],
      },
    ];
  },
};

export default nextConfig;