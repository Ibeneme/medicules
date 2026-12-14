/**
 * API configuration
 * Change BASE_URL for production / staging.
 */
export const API_CONFIG = {
  BASE_URL: (process.env.NEXT_PUBLIC_API_URL || "https://medicules-server.onrender.com").replace(/\/$/, ""),
  TIMEOUT_MS: 30_000,
  /** localStorage keys */
  ACCESS_TOKEN_KEY: "mb_access_token",
  REFRESH_TOKEN_KEY: "mb_refresh_token",
  USER_KEY: "mb_user",
  ACTIVE_FACILITY_KEY: "mb_active_facility",
  /** last known roles/permissions per facility (localStorage) */
  ACCESS_KEY: "mb_access",
} as const;

export default API_CONFIG;
