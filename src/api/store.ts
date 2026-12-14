/**
 * Redux store setup (Redux Toolkit).
 * Drop this into your Next.js app and wrap with <Provider store={store}>.
 */
import { configureStore } from "@reduxjs/toolkit";
import rootReducer from "./slices";
import { API_CONFIG } from "./config";
import { DAY, removeCookie, setCookie } from "@/utils/cookies";
import { storeRemove, storeSet } from "@/utils/browser-store";

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefault) =>
    getDefault({
      serializableCheck: false,
    }),
  devTools: process.env.NODE_ENV !== "production",
});

/* Remember the active facility so it is available on the first render after a reload. */
if (typeof window !== "undefined") {
  let last: unknown;
  store.subscribe(() => {
    const { activeFacilityId, activeFacility } = store.getState().facilities;
    if (activeFacilityId === last) return;
    last = activeFacilityId;
    try {
      if (activeFacilityId) {
        // cookies hold ~4 KB: keep the details only when they fit
        const full = JSON.stringify({ activeFacilityId, activeFacility });
        setCookie(API_CONFIG.ACTIVE_FACILITY_KEY, full.length < 3000 ? full : JSON.stringify({ activeFacilityId, activeFacility: null }), { maxAge: 30 * DAY });
      } else {
        removeCookie(API_CONFIG.ACTIVE_FACILITY_KEY);
      }
    } catch {
      /* storage unavailable (private mode / quota): ignore */
    }
  });
}

/* Remember the last known permissions so the first paint after a reload is correct.
   (Kept in the on-device store: too big for a cookie.) */
if (typeof window !== "undefined") {
  let lastAccess: unknown;
  store.subscribe(() => {
    const { byFacility } = store.getState().access;
    if (byFacility === lastAccess) return;
    lastAccess = byFacility;
    try {
      const u = store.getState().auth.user;
      const userId = u?._id || u?.id;
      // tagged with the user id so a different person logging in on this browser never inherits it
      if (userId && Object.keys(byFacility).length) {
        void storeSet(API_CONFIG.ACCESS_KEY, JSON.stringify({ userId, byFacility }));
      } else {
        void storeRemove(API_CONFIG.ACCESS_KEY);
      }
    } catch {
      /* ignore */
    }
  });
}

export type AppDispatch = typeof store.dispatch;
export type { RootState } from "./slices";

