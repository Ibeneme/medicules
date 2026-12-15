import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";
import Cookies from "js-cookie";
import { API_CONFIG } from "./config";
import { emitPaymentGate, isPaymentRequiredBody } from "@/lib/billing/paymentGate";
import { storeRemove } from "@/utils/browser-store";

/* ── redirection helper ────────────────────────────────────── */
function redirectToLogin() {
  if (typeof window === "undefined") return;
  // Prevent infinite loops if already on the login page
  if (window.location.pathname.includes("/login")) return;

  const next = window.location.pathname.startsWith("/dashboard") ? `?next=${encodeURIComponent(window.location.pathname)}` : "";
  window.location.replace(`/login${next}`);
}

/* ── token & cookie helpers ────────────────────────────────── */
export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return Cookies.get(API_CONFIG.ACCESS_TOKEN_KEY) || null;
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return Cookies.get(API_CONFIG.REFRESH_TOKEN_KEY) || null;
}

/** When a JWT expires (from its "exp"), so its cookie lives exactly as long as the token. */
function jwtExpiry(t: string): Date | undefined {
  try {
    const p = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof p.exp === "number" ? new Date(p.exp * 1000) : undefined;
  } catch {
    return undefined;
  }
}

export function setTokens(access: string, refresh?: string) {
  if (typeof window === "undefined") return;
  const secure = window.location.protocol === "https:";
  // Persistent cookies: the sign-in survives closing the browser, until the refresh token's 120 days run out.
  Cookies.set(API_CONFIG.ACCESS_TOKEN_KEY, access, { secure, sameSite: "strict", expires: jwtExpiry(access) });
  if (refresh) {
    Cookies.set(API_CONFIG.REFRESH_TOKEN_KEY, refresh, { secure, sameSite: "strict", expires: jwtExpiry(refresh) });
  }
}

/**
 * Get a new daily access token from the refresh token. One at a time across ALL tabs (Web Locks),
 * so tabs never race each other; a tab that waited just picks up the token the other tab saved.
 * Resolves to the new access token, or rejects when the sign-in is over.
 */
let refreshing: Promise<string> | null = null;
export function refreshSession(): Promise<string> {
  if (refreshing) return refreshing;
  const startedWith = getRefreshToken();
  const run = async () => {
    const current = getRefreshToken();
    const ttl = accessTokenTtl();
    // another tab already refreshed while we waited
    if (current && current !== startedWith && ttl !== null && ttl > 60) return getAccessToken() as string;
    if (!current) throw new Error("No refresh token");
    const { data } = await axios.post(`${API_CONFIG.BASE_URL}/auth/refresh`, { refreshToken: current });
    const access = data?.data?.accessToken as string;
    setTokens(access, data?.data?.refreshToken as string | undefined);
    return access;
  };
  const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  refreshing = (locks ? (locks.request("mb-auth-refresh", run) as unknown as Promise<string>) : run()).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** Seconds until the access token expires (JWT "exp"); null if missing/unreadable. */
export function accessTokenTtl(): number | null {
  const t = getAccessToken();
  if (!t) return null;
  try {
    const p = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof p.exp === "number" ? p.exp - Date.now() / 1000 : null;
  } catch {
    return -1; // malformed → treat as expired
  }
}

/** Sign out everywhere: clear tokens, tell other tabs, go to sign-in. */
export function forceLogout() {
  clearTokens();
  try {
    new BroadcastChannel("mb-auth").postMessage("logout");
  } catch {
    /* old browsers */
  }
  redirectToLogin();
}

export function clearTokens() {
  if (typeof window === "undefined") return;
  Cookies.remove(API_CONFIG.ACCESS_TOKEN_KEY);
  Cookies.remove(API_CONFIG.REFRESH_TOKEN_KEY);
  Cookies.remove(API_CONFIG.USER_KEY);
  Cookies.remove(API_CONFIG.ACTIVE_FACILITY_KEY);
  // on-device data belongs to the signed-out user: permissions, drafts and cached lists
  void storeRemove(API_CONFIG.ACCESS_KEY);
}

/* ── axios instance ────────────────────────────────────────── */
const api: AxiosInstance = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: API_CONFIG.TIMEOUT_MS,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

/* attach access token on every request */
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken();
  if (!token) {
    // Optional: If you want to block requests immediately when there's no access token client-side
    // clearTokens();
    // redirectToLogin();
  } else {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/* Broadcast after any successful write to a consultation/pharmacy/labs/radiology endpoint — the
   floating carts hook listens for this to refresh instantly. This exists because the server's
   live notification push deliberately skips the socket of whoever TRIGGERED the event (so you
   don't get notified of your own action) — exactly the common case here, a clinician opening or
   closing their OWN consultation. Without this, that clinician's own cart would only catch up on
   the next 30s poll. Cheap and harmless if other users' actions double-trigger a refresh too. */
const CART_MUTATION_URL_PATTERN = /\/consultations|\/pharmacy|\/labs|\/radiology/i;
function broadcastIfCartMutation(res: { config: InternalAxiosRequestConfig }) {
  if (typeof window === "undefined") return;
  const method = (res.config.method || "get").toLowerCase();
  if (method === "get") return;
  const url = String(res.config.url || "");
  if (CART_MUTATION_URL_PATTERN.test(url)) {
    window.dispatchEvent(new CustomEvent("mb:cart-mutation", { detail: { url, method } }));
  }
}

api.interceptors.response.use(
  (res) => {
    broadcastIfCartMutation(res);
    return res;
  },
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    /* Payment Gating / Billing Lobby — a gated clinical create-action was blocked because the
       patient has outstanding billing. This is purely an ADDITIONAL reaction (broadcast so any
       mounted PaymentLobbyModal can show the lobby); the error is still rejected normally below so
       each screen's own toast/form-error handling keeps working exactly as before. */
    if (error.response?.status === 402 && typeof window !== "undefined") {
      const body = error.response.data;
      if (isPaymentRequiredBody(body)) {
        emitPaymentGate({ gate: body.gate, requestUrl: String(original?.url || ""), at: Date.now() });
      }
    }

    if (error.response?.status === 403 && typeof window !== "undefined") {
      const url = String(original?.url || "");
      // /access/me itself failing must not loop
      if (!url.includes("/access/me")) {
        window.dispatchEvent(
          new CustomEvent("mb:forbidden", {
            detail: { url, message: (error.response.data as { message?: string } | undefined)?.message },
          }),
        );
      }
    }

    if (error.response?.status !== 401 || original._retry) {
      if (error.response?.status === 401) {
        clearTokens();
        redirectToLogin();
      }
      return Promise.reject(error);
    }

    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      clearTokens();
      redirectToLogin();
      return Promise.reject(error);
    }

    original._retry = true;
    try {
      const newAccess = await refreshSession();
      original.headers.Authorization = `Bearer ${newAccess}`;
      return api(original);
    } catch (refreshErr) {
      // only a real "no" from the server ends the sign-in; a network blip just fails this request
      if (axios.isAxiosError(refreshErr) && !refreshErr.response) return Promise.reject(refreshErr);
      clearTokens();
      redirectToLogin();
      return Promise.reject(refreshErr);
    }
  },
);

export default api;

/* ── typed API helpers ─────────────────────────────────────── */
export type ApiSuccess<T = unknown> = {
  success: true;
  message?: string;
  data: T;
  meta?: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
};

export type ApiErrorBody = {
  success?: false;
  message?: string;
  errors?: Array<{ path: string; message: string }>;
  lockedUntil?: string;
  retryAfterSeconds?: number;
  /** present on the Payment Gating 402s — see lib/billing/paymentGate.ts for the full `gate` shape */
  code?: string;
  gate?: unknown;
  /** present on 409s from patients.service.ts#deletePatient when `force` wasn't set (code: "PATIENT_HAS_ACTIVE_RECORDS") */
  blockers?: string[];
};

/** Pulls the backend's `blockers` string list (deletion-safety warnings) off an axios error response, when present. */
export function getErrorBlockers(err: unknown): string[] | undefined {
  if (axios.isAxiosError(err)) {
    const body = err.response?.data as ApiErrorBody | undefined;
    return body?.blockers;
  }
  return undefined;
}

/** Pulls the backend's `code` field (e.g. "PAYMENT_REQUIRED", "CONSULTATION_EXPIRED", "VITALS_STALE")
 *  off an axios error response, when present, so callers can branch on it instead of just the message. */
export function getErrorCode(err: unknown): string | undefined {
  if (axios.isAxiosError(err)) {
    const body = err.response?.data as ApiErrorBody | undefined;
    return body?.code;
  }
  return undefined;
}

export function getErrorMessage(err: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(err)) {
    const body = err.response?.data as ApiErrorBody | undefined;
    if (body?.code === "PAYMENT_REQUIRED") {
      // The Billing Lobby modal (mounted near the app root) shows the real detail; this is just the
      // fallback text for a screen that only has room for a one-line error/toast.
      return body.message || "This action needs billing clearance. See the payment lobby for details.";
    }
    if (body?.message) return body.message;
    if (body?.errors?.length) return body.errors.map((e) => e.message).join(", ");
    if (err.message) return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

/** AI plan-gating / quota codes the server raises from subscriptionService.assertAiAllowed. */
export type AiQuotaCode = "SUBSCRIPTION_REQUIRED" | "PLAN_UPGRADE_REQUIRED" | "AI_QUOTA_EXCEEDED";
const AI_QUOTA_CODES: AiQuotaCode[] = ["SUBSCRIPTION_REQUIRED", "PLAN_UPGRADE_REQUIRED", "AI_QUOTA_EXCEEDED"];

/**
 * If an error is one of the AI plan-gating / quota rejections (402/403/429 with a known code),
 * return its code + message so the UI can show an inline upgrade prompt; otherwise null.
 */
export function parseAiQuotaError(err: unknown): { code: AiQuotaCode; message: string } | null {
  if (!axios.isAxiosError(err)) return null;
  const body = err.response?.data as ApiErrorBody | undefined;
  const code = body?.code as AiQuotaCode | undefined;
  if (code && AI_QUOTA_CODES.includes(code)) {
    return { code, message: body?.message || "Your plan doesn't allow this AI action right now." };
  }
  return null;
}