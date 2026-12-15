"use client";

import { useEffect } from "react";
import { accessTokenTtl, forceLogout, getRefreshToken, refreshSession } from "@/api/services";
import axios from "axios";

/* Keeps the dashboard honest about the session:
   - no tokens at all → sign out immediately
   - access token expired and no refresh token → sign out immediately
   - access token (1 day) within 10 minutes of expiring and a refresh token present → renew it quietly
     in the background, so nobody ever sees a failed request; sign out only if the server says no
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
      if (ttl === null || ttl <= 10 * 60) {
        busy = true;
        try {
          await refreshSession();
        } catch (e) {
          // offline or server unreachable: keep the session and try again on the next check
          if (!(axios.isAxiosError(e) && !e.response)) forceLogout();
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
