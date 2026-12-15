/**
 * cookies.ts: the one place the web app reads and writes browser cookies.
 *
 * SSR-safe (does nothing on the server), always Path=/ and SameSite=Lax, Secure in production,
 * and every cookie gets a Max-Age. Values are URI-encoded; JSON helpers are below.
 *
 * Cookies are small (about 4 KB each) and travel with every request, so only short settings
 * belong here. Large things (drafts, cached lists) go in "@/utils/browser-store" (IndexedDB).
 */

export const DAY = 86_400;
export const YEAR = 365 * DAY;

export type CookieCategory = "necessary" | "preferences" | "analytics";
export type CookieOptions = {
  /** seconds; default one year */
  maxAge?: number;
  /** which consent category this cookie falls under; non-necessary cookies are skipped without consent */
  category?: CookieCategory;
};

const isBrowser = () => typeof document !== "undefined";
const secure = () => (process.env.NODE_ENV === "production" && typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "");

export function getCookie(name: string): string | null {
  if (!isBrowser()) return null;
  const hit = document.cookie.split("; ").find((p) => p.startsWith(`${encodeURIComponent(name)}=`));
  if (!hit) return null;
  try {
    return decodeURIComponent(hit.slice(hit.indexOf("=") + 1));
  } catch {
    return null;
  }
}

export function setCookie(name: string, value: string, opts: CookieOptions = {}): boolean {
  if (!isBrowser()) return false;
  const { maxAge = YEAR, category = "necessary" } = opts;
  if (category !== "necessary" && !hasConsent(category)) return false;
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Path=/; Max-Age=${Math.round(maxAge)}; SameSite=Lax${secure()}`;
  return true;
}

export function removeCookie(name: string) {
  if (!isBrowser()) return;
  document.cookie = `${encodeURIComponent(name)}=; Path=/; Max-Age=0; SameSite=Lax${secure()}`;
}

export function getJsonCookie<T>(name: string): T | null {
  const raw = getCookie(name);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function setJsonCookie(name: string, value: unknown, opts?: CookieOptions) {
  return setCookie(name, JSON.stringify(value), opts);
}

/* ── consent ──────────────────────────────────────────────────── */

export const CONSENT_COOKIE = "medicules_cookie_consent";
export type CookieConsent = { necessary: true; preferences: boolean; analytics: boolean; updatedAt: string; v: 1 };

export function getConsent(): CookieConsent | null {
  const c = getJsonCookie<CookieConsent>(CONSENT_COOKIE);
  return c && c.v === 1 ? c : null;
}

export function hasConsent(category: CookieCategory): boolean {
  if (category === "necessary") return true;
  return !!getConsent()?.[category];
}

/** Save the choice for a year. Turning a category off clears the cookies that belong to it. */
export function saveConsent(choice: { preferences: boolean; analytics: boolean }) {
  const consent: CookieConsent = { necessary: true, preferences: !!choice.preferences, analytics: !!choice.analytics, updatedAt: new Date().toISOString(), v: 1 };
  setJsonCookie(CONSENT_COOKIE, consent, { maxAge: YEAR });
  if (!consent.preferences) PREFERENCE_COOKIES.forEach((n) => (typeof n === "string" ? removeCookie(n) : clearByPrefix(n.prefix)));
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("cookie-consent", { detail: consent }));
  return consent;
}

/** Ask the banner to open its settings (used by "Cookie settings" links). */
export function openCookieSettings() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("cookie-settings:open"));
}

/** Cookies that only remember how you like things laid out (category "preferences"). */
const PREFERENCE_COOKIES: Array<string | { prefix: string }> = ["help-btn-pos", "shop-theme", { prefix: "emr_floating_carts_pos_" }];

function clearByPrefix(prefix: string) {
  if (!isBrowser()) return;
  document.cookie.split("; ").forEach((p) => {
    const n = decodeURIComponent(p.split("=")[0]);
    if (n.startsWith(prefix)) removeCookie(n);
  });
}
