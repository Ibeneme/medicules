import axios, { type AxiosInstance } from "axios";
import Cookies from "js-cookie";
import { API_CONFIG } from "@/api/config";

/**
 * Dedicated Landlord console API client — deliberately NOT the shared `api` instance
 * from @/api/services (that one redirects to the TENANT "/login" on a 401 and shares
 * the tenant's cookie keys). Keeping this separate means a browser can hold a tenant
 * session and a Landlord session at the same time without either clobbering the other.
 */
const LANDLORD_TOKEN_KEY = "landlord_access_token";

export function getLandlordToken(): string | null {
  if (typeof window === "undefined") return null;
  return Cookies.get(LANDLORD_TOKEN_KEY) || null;
}

export function setLandlordToken(token: string) {
  if (typeof window === "undefined") return;
  Cookies.set(LANDLORD_TOKEN_KEY, token, { secure: true, sameSite: "strict" });
}

export function clearLandlordToken() {
  if (typeof window === "undefined") return;
  Cookies.remove(LANDLORD_TOKEN_KEY);
}

export const landlordApi: AxiosInstance = axios.create({
  baseURL: `${API_CONFIG.BASE_URL}/landlord`,
  timeout: API_CONFIG.TIMEOUT_MS,
  headers: { "Content-Type": "application/json", Accept: "application/json" },
});

landlordApi.interceptors.request.use((config) => {
  const token = getLandlordToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

landlordApi.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error?.response?.status === 401 && typeof window !== "undefined" && !window.location.pathname.includes("/landlord/login")) {
      clearLandlordToken();
      window.location.href = "/landlord/login";
    }
    return Promise.reject(error);
  },
);
