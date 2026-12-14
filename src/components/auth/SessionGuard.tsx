"use client";

import { useEffect } from "react";
import api, { accessTokenTtl, forceLogout, getRefreshToken } from "@/api/services";

/* Keeps the dashboard honest about the session:
   - no tokens at all → sign out immediately
   - access token expired and no refresh token → sign out immediately
   - access token expired but refresh token present → one quick API call lets the interceptor refresh,
     or sign out if the refresh is rejected
   Runs on load, every 30 s, when the tab regains focus, and when another tab signs out. */
export function SessionGuard() {
  useEffect(() => {
    let busy = false;
    const check = async () => {
      if (busy) return;
      const ttl = accessTokenTtl();
      const refresh = getRefreshToken();
      if (ttl === null && !refresh) return forceLogout();
      if ((ttl === null || ttl <= 5) && !refresh) return forceLogout();
      if (ttl === null || ttl <= 5) {
        busy = true;
        try {
          await api.get("/users/me"); // 401 → interceptor refreshes, or signs out
        } catch {
          /* the interceptor already handled it */
        } finally {
          busy = false;
        }
      }
    };
    void check();
    const t = setInterval(check, 30_000);
    const onVis = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onVis);
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel("mb-auth");
      bc.onmessage = (e) => e.data === "logout" && forceLogout();
    } catch {
      /* ignore */
    }
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
      bc?.close();
    };
  }, []);
  return null;
}
