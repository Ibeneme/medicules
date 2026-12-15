import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale } from "@/i18n/config";

/**
 * Top-level routes that live OUTSIDE the `[lang]` folder (app/dashboard/*, app/landlord/*)
 * rather than under app/[lang]/*. These must never be locale-rewritten/redirected, or they get
 * rewritten to e.g. /en/landlord/login — which matches nothing (landlord/login only exists at
 * the top level, not nested under [lang]) and falls through to app/[lang]/[...rest]'s
 * notFound(), producing the marketing site's branded 404 page instead of the real route.
 *
 * Originally only "/dashboard" was excepted here (see the dashboard-404 fix below) — "/landlord"
 * hit exactly the same bug and is now excepted too.
 *
 * IMPORTANT: "/auth", "/login", "/get-started", "/telehealth", "/forgot-password" and
 * "/reset-password" must NOT be in this list. Unlike /dashboard and /landlord, those pages live
 * UNDER app/[lang]/(auth)/* and app/[lang]/telehealth/* — they need the locale rewrite
 * (/get-started -> /en/get-started) to resolve at all. Skipping the rewrite for them makes Next
 * treat the first path segment ("get-started") as the `[lang]` param itself, isLocale() rejects
 * it, and LangLayout 404s — this is the exact bug that put them here before; don't re-add them.
 *
 * Kept in sync with the route list components/main/ConditionalLayout.tsx already uses to decide
 * which paths get marketing chrome — add a new top-level (non-[lang]) route to both places
 * together.
 */
const SHOP_HOSTS = (process.env.SHOP_HOSTS ?? "shop.medicules.com,shop.localhost").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
const STATIC_ROOTS = ["/dashboard", "/landlord", "/shop"]; // /shop = public pharmacy storefronts

/**
 * Baseline security headers (CSP, frame-ancestors, etc.) — applied here rather than in a
 * separate middleware.ts, since Next.js 16 only allows one of middleware.ts/proxy.ts and this
 * project already uses proxy.ts.
 *
 * Deliberately moderate, not a hard lock-down:
 *  - script-src/style-src keep 'unsafe-inline' because Next.js's own hydration bootstrap and a
 *    lot of this app's inline `style={{...}}` usage depend on it; a nonce-based setup would be a
 *    bigger, riskier change than "add security headers" should be.
 *  - script-src/frame-src/connect-src explicitly allow Paystack's domains —
 *    components/landing-page/pricing/pricing.tsx injects https://js.paystack.co/v1/inline.js for
 *    the inline checkout widget; without this the CSP would silently break every payment flow.
 *  - frame-src/img-src allow `blob:` — components/ui/ResultFilePreviews.tsx and the consultation
 *    attachment preview render uploaded files via blob: object URLs before they're saved.
 *  - Permissions-Policy only locks down geolocation (unused anywhere in this codebase) —
 *    NOT camera/microphone, since components/telemedicine/TelehealthRoom.tsx calls
 *    getUserMedia() directly for video consultations and blocking those would silently break
 *    telehealth.
 *
 * I couldn't run a real Next.js build in this sandbox, so this is reviewed-but-unbuilt: after
 * merging, load a few pages (dashboard, patient attachments, pricing/checkout, telehealth) with
 * devtools open and check the console for CSP violations before relying on this in production.
 */
const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || "https://medicules-server.onrender.com").replace(/\/$/, "");

// Origins allowed to embed Medicules in an iframe (BT portfolio preview).
const ALLOWED_FRAME_ANCESTORS = [
  "'self'",
  "https://www.boringthinkers.com",
  "https://boringthinkers.com",
  "http://localhost:5173",
].join(" ");

function csp() {
    return [
        `default-src 'self'`,
        `script-src 'self' 'unsafe-inline' https://js.paystack.co`,
        `style-src 'self' 'unsafe-inline'`,
        `img-src 'self' data: blob: https:`,
        `font-src 'self' data: https://www.pickars.com`,
        `connect-src 'self' ${API_ORIGIN} ws: wss: https://api.paystack.co`,
        `frame-src 'self' blob: https://checkout.paystack.com https://js.paystack.co`,
        `media-src 'self' blob:`,
        `object-src 'none'`,
        `base-uri 'self'`,
        `frame-ancestors ${ALLOWED_FRAME_ANCESTORS}`,
    ].join("; ");
}

function withSecurityHeaders(res: NextResponse) {
    res.headers.set("Content-Security-Policy", csp());
    res.headers.set("X-Content-Type-Options", "nosniff");
    // X-Frame-Options removed — CSP frame-ancestors above handles framing control
    // with multi-origin support. X-Frame-Options only supports a single origin.
    res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    res.headers.set("Permissions-Policy", "geolocation=()");
    return res;
}

/**
 * FIX dashboard 404 (and now landlord 404):
 * Old code rewrote /dashboard -> /en/dashboard, but pages are at app/dashboard
 * (not app/[lang]/dashboard). Skipping the rewrite fixes the 404. Same reasoning extended to
 * every path in STATIC_ROOTS.
 */
export function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const first = pathname.split("/")[1];

    // Storefront domain: shop.medicules.com/<store-link> serves /shop/<store-link>.
    // Set SHOP_HOSTS (comma separated) to the shop domain(s); shop.localhost works in development.
    const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
    if (SHOP_HOSTS.includes(host)) {
        // shop.medicules.com → the online-store landing page
        if (!first) {
            const url = request.nextUrl.clone();
            url.pathname = "/shop";
            return withSecurityHeaders(NextResponse.rewrite(url));
        }
        // shop.medicules.com/shop/<store> → shop.medicules.com/<store> (one address per store)
        if (first === "shop") {
            const url = request.nextUrl.clone();
            url.pathname = pathname.replace(/^\/shop/, "") || "/";
            return withSecurityHeaders(NextResponse.redirect(url, 308));
        }
        const rest = pathname.split("/").slice(2).filter(Boolean);
        const ogImage = rest.length === 2 && rest[1] === "opengraph-image"; // product share picture
        if (!/^[a-z0-9-]{2,60}$/.test(first) || (rest.length > 1 && !ogImage) || rest.some((x) => !/^[a-zA-Z0-9_-]{1,64}$/.test(x)))
            return withSecurityHeaders(NextResponse.rewrite(new URL("/404", request.url)));
        const url = request.nextUrl.clone();
        url.pathname = `/shop/${[first, ...rest].join("/")}`;
        return withSecurityHeaders(NextResponse.rewrite(url));
    }

    // "Set up your store" button (from the shop landing page, another domain that can't see our sign-in):
    // signed in → store setup, otherwise → sign up.
    if (pathname === "/start-store") {
        const hasSession = request.cookies.has("mb_access_token") || request.cookies.has("mb_refresh_token");
        const url = request.nextUrl.clone();
        url.search = "";
        url.pathname = hasSession ? "/dashboard/pharmacy/setup" : "/get-started";
        if (hasSession) url.searchParams.set("tab", "store");
        return withSecurityHeaders(NextResponse.redirect(url));
    }

    // In production the stores live on the shop domain: medicules.com/shop/<store> → shop.medicules.com/<store>
    const shopUrl = process.env.NEXT_PUBLIC_SHOP_URL?.replace(/\/$/, "");
    if (shopUrl && process.env.NODE_ENV === "production" && (pathname === "/shop" || pathname.startsWith("/shop/"))) {
        return withSecurityHeaders(NextResponse.redirect(new URL(`${shopUrl}${pathname.replace(/^\/shop/, "") || "/"}${request.nextUrl.search}`), 308));
    }

    // Already signed in → the sign-in, sign-up and reset pages go straight to the dashboard (or to ?next= inside it).
    // (Reactivate stays open: a deactivated account has no session.) A failed session clears these cookies first, so no loop.
    const authPage = (isLocale(first) ? pathname.slice(first.length + 1) : pathname).replace(/\/$/, "");
    if (["/login", "/get-started", "/forgot-password"].includes(authPage)) {
        const hasSession = request.cookies.has("mb_access_token") || request.cookies.has("mb_refresh_token");
        if (hasSession) {
            const next = request.nextUrl.searchParams.get("next") ?? "";
            const url = request.nextUrl.clone();
            url.search = "";
            url.pathname = /^\/dashboard(\/|$)/.test(next) ? next : "/dashboard";
            return withSecurityHeaders(NextResponse.redirect(url));
        }
    }

    // Dashboard needs a session: with no tokens at all, go to sign-in before rendering anything.
    if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
        const hasSession = request.cookies.has("mb_access_token") || request.cookies.has("mb_refresh_token");
        if (!hasSession) {
            const url = request.nextUrl.clone();
            url.pathname = "/login";
            url.search = `?next=${encodeURIComponent(pathname)}`;
            return withSecurityHeaders(NextResponse.redirect(url));
        }
    }

    if (STATIC_ROOTS.some((root) => pathname === root || pathname.startsWith(`${root}/`))) {
        return withSecurityHeaders(NextResponse.next());
    }

    if (first === defaultLocale) {
        const url = request.nextUrl.clone();
        url.pathname = pathname.slice(first.length + 1) || "/";
        return withSecurityHeaders(NextResponse.redirect(url, 308));
    }
    if (isLocale(first)) return withSecurityHeaders(NextResponse.next());

    const url = request.nextUrl.clone();
    url.pathname = `/${defaultLocale}${pathname === "/" ? "" : pathname}`;
    return withSecurityHeaders(NextResponse.rewrite(url));
}

export const config = {
    matcher: ["/((?!_next|api|.*\\..*).*)"],
};