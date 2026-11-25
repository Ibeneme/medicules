"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import api from "@/api/services";
import API_CONFIG from "@/api/config";
import { useAppSelector } from "@/api/hooks";
import { useFacilityId } from "@/hooks/useFacilityId";

/**
 * The four floating "carts" shown bottom-right across the dashboard: an at-a-glance,
 * click-through count of things the signed-in clinician/staff member has open right now —
 * an in-progress consultation, a prescription to action, a lab result, a radiology result.
 *
 * Deliberately bypasses the `notifications` / `clinical` redux slices and talks to the API
 * directly: those slices are shared, single-list state also driven by the Notifications page
 * and the Consultations list, and polling them from here would race with whatever filters
 * those pages set. This hook keeps its own local state instead.
 *
 * Real-time: on top of the 30s poll (a safety net for missed/offline events), this hook opens
 * its own small socket to the server's existing "/notifications" namespace — the same one the
 * notification bell already pushes through — and refreshes immediately whenever a
 * clinical/pharmacy/labs/radiology event comes in. That's what makes a cart appear/disappear
 * the instant a consultation opens or closes, a prescription is written, or a result lands,
 * instead of waiting up to 30s for the next poll.
 */

export type CartKind = "consultation" | "pharmacy" | "labs" | "radiology";

export interface CartItem {
  id: string;
  title: string;
  subtitle?: string;
  time?: string;
  href: string;
}

export interface CartBucket {
  count: number;
  items: CartItem[];
}

export type CartBuckets = Record<CartKind, CartBucket>;

const EMPTY_BUCKET: CartBucket = { count: 0, items: [] };
const emptyBuckets = (): CartBuckets => ({
  consultation: { ...EMPTY_BUCKET },
  pharmacy: { ...EMPTY_BUCKET },
  labs: { ...EMPTY_BUCKET },
  radiology: { ...EMPTY_BUCKET },
});

interface RawQueueItem {
  patientId: string;
  patientName: string;
  consultation: {
    _id?: string;
    title?: string;
    complaint?: string;
    consultedAt?: string | Date;
    status?: "open" | "inview" | "completed" | "cancelled" | string;
    doctor?: string | { _id?: string };
    assignedDoctor?: string | { _id?: string };
  };
}

function refersTo(v: string | { _id?: string } | undefined, userId: string): boolean {
  if (!v || !userId) return false;
  const id = typeof v === "string" ? v : v._id;
  return id === userId;
}

interface RawNotification {
  id: string;
  title: string;
  body?: string;
  type: string;
  createdAt: string;
  entity?: { model?: string; id?: string; patientId?: string };
}

// The product's real "is this consultation open" states — a per-patient consultation session
// embedded on the Patient record (not the separate, largely-unused modules/clinical collection):
// 'open' = queued/assigned but not yet started, 'inview' = the doctor is actively in the session.
const OPEN_STATUSES = new Set(["open", "inview"]);

const POLL_MS = 30000;

/** every failed call is logged loudly with its own tag — look for "[floating-carts]" in the console. */
function logFail(tag: string, err: unknown) {
  const status = (err as any)?.response?.status;
  const body = (err as any)?.response?.data;
  const url = (err as any)?.config?.url;
  // eslint-disable-next-line no-console
  console.error(`[floating-carts] ${tag} failed`, { url, status, body, err });
}

// Notification modules (see NotifyInput["module"] on the backend) that should bump one of these
// four carts the instant they fire. 'clinical' carries consultation.opened/consultation.closed.
const CART_MODULES = new Set(["clinical", "pharmacy", "labs", "radiology"]);

/** How quickly to react to a push event. Debounced so a burst of events (e.g. several lab
 * results landing back-to-back) collapses into one refresh instead of hammering the API. */
const REALTIME_DEBOUNCE_MS = 250;

export function useFloatingCarts() {
  const { facilityId } = useFacilityId();
  const user = useAppSelector((s) => s.auth.user) as { _id?: string; id?: string } | null;
  const userId = user?._id || user?.id || "";

  const [buckets, setBuckets] = useState<CartBuckets>(emptyBuckets());
  const mountedRef = useRef(true);

  const refresh = useCallback(async () => {
    if (!facilityId) {
      // eslint-disable-next-line no-console
      console.warn("[floating-carts] skipped — no active facilityId yet");
      return;
    }
    const base = `/companies/${facilityId}`;

    const consultations = (async (): Promise<CartBucket> => {
      if (!userId) {
        // eslint-disable-next-line no-console
        console.warn("[floating-carts] no signed-in user id — skipping the consultation cart");
        return { ...EMPTY_BUCKET };
      }
      try {
        // The company-wide consultations feed — NOT queue/mine, which only matches
        // `assignedDoctor` (set only once a consultation is explicitly picked up from the
        // unassigned pool). A consultation you started yourself has `doctor` set to you but
        // may never go through that pickup step, so queue/mine silently misses it. Match on
        // either field instead.
        const { data } = await api.get(`${base}/patients/company-consultations`, {
          params: { limit: 100 },
        });
        const rows: RawQueueItem[] = data?.data || [];
        const open = rows.filter(
          (r) =>
            OPEN_STATUSES.has(String(r.consultation?.status || "").toLowerCase()) &&
            (refersTo(r.consultation?.doctor, userId) || refersTo(r.consultation?.assignedDoctor, userId)),
        );
        return {
          count: open.length,
          items: open.slice(0, 10).map((r) => ({
            id: r.consultation._id || r.patientId,
            title: r.patientName || "Patient",
            subtitle: r.consultation.title || r.consultation.complaint,
            time: r.consultation.consultedAt as string | undefined,
            href: `/dashboard/patients/${r.patientId}/consultations/${r.consultation._id || ""}`,
          })),
        };
      } catch (err) {
        logFail("consultations (company-consultations)", err);
        return { ...EMPTY_BUCKET };
      }
    })();

    const counts = (async (): Promise<Record<string, number>> => {
      try {
        const { data } = await api.get(`${base}/notifications/counts`);
        return data?.data?.byModule || {};
      } catch (err) {
        logFail("notification counts", err);
        return {};
      }
    })();

    const notifBucket = (module: "pharmacy" | "labs" | "radiology", toHref: (n: RawNotification) => string) =>
      (async (): Promise<CartBucket> => {
        try {
          const { data } = await api.get(`${base}/notifications`, {
            params: { module, unreadOnly: true, limit: 20 },
          });
          const rows: RawNotification[] = data?.data?.items || [];
          return {
            count: rows.length, // overwritten below with the authoritative server-side count
            items: rows.slice(0, 10).map((n) => ({
              id: n.id,
              title: n.title,
              subtitle: n.body,
              time: n.createdAt,
              href: toHref(n),
            })),
          };
        } catch (err) {
          logFail(`notifications (${module})`, err);
          return { ...EMPTY_BUCKET };
        }
      })();

    const [consultation, pharmacy, labs, radiology, byModule] = await Promise.all([
      consultations,
      notifBucket("pharmacy", (n) => (n.entity?.id ? `/dashboard/pharmacy/prescriptions/${n.entity.id}` : "/dashboard/pharmacy/prescriptions")),
      notifBucket("labs", (n) => (n.entity?.id ? `/dashboard/labs/requests/${n.entity.id}` : "/dashboard/labs/results")),
      notifBucket("radiology", (n) => (n.entity?.id ? `/dashboard/radiology/requests/${n.entity.id}` : "/dashboard/radiology/results")),
      counts,
    ]);

    // the list calls are capped (limit: 20) for the sheet's sake — the counts endpoint has the
    // real, uncapped unread total per module, so badges stay accurate past 20 pending items.
    pharmacy.count = byModule.pharmacy ?? pharmacy.count;
    labs.count = byModule.labs ?? labs.count;
    radiology.count = byModule.radiology ?? radiology.count;

    if (!mountedRef.current) return;
    // eslint-disable-next-line no-console
    console.log("[floating-carts] refreshed", {
      consultation: consultation.count,
      pharmacy: pharmacy.count,
      labs: labs.count,
      radiology: radiology.count,
    });
    setBuckets({ consultation, pharmacy, labs, radiology });
  }, [facilityId, userId]);

  useEffect(() => {
    mountedRef.current = true;
    refresh();
    const t = setInterval(refresh, POLL_MS);
    return () => {
      mountedRef.current = false;
      clearInterval(t);
    };
  }, [refresh]);

  // Real-time push: a thin direct connection to the existing "/notifications" Socket.IO
  // namespace (the same one the bell/notifications page would use via connectRealtime()),
  // kept separate from that shared plumbing on purpose — this hook only ever wants "something
  // changed, refetch", never the shared slice's list state.
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  useEffect(() => {
    if (!facilityId || !userId) return;

    let disposed = false;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const triggerRefresh = (reason: string) => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (disposed) return;
        // eslint-disable-next-line no-console
        console.log(`[floating-carts] realtime event → refreshing (${reason})`);
        refresh();
      }, REALTIME_DEBOUNCE_MS);
    };

    const socket: Socket = io(`${API_CONFIG.BASE_URL}/notifications`, {
      auth: (cb) => cb({ token: accessToken || "" }),
      transports: ["websocket", "polling"],
      reconnectionDelayMax: 10_000,
    });

    socket.on("connect", () => {
      // eslint-disable-next-line no-console
      console.log("[floating-carts] realtime connected");
    });
    socket.on("disconnect", (reason) => {
      // eslint-disable-next-line no-console
      console.warn("[floating-carts] realtime disconnected", reason);
      if (reason === "io server disconnect") socket.connect();
    });
    socket.on("connect_error", (err) => {
      // eslint-disable-next-line no-console
      console.warn("[floating-carts] realtime connect_error — falling back to the 30s poll", err?.message);
    });
    // "ready" fires right after connect (and on every reconnect) — treat it as "we may have
    // missed something while offline/reconnecting" and refresh once to be sure we're caught up.
    socket.on("ready", () => triggerRefresh("ready"));
    socket.on("notification:new", (n: { module?: string; type?: string }) => {
      if (n?.module && CART_MODULES.has(n.module)) triggerRefresh(`notification:new (${n.module}/${n.type || "?"})`);
    });

    // The live push above intentionally excludes the socket of whoever triggered the event (see
    // the "mb:cart-mutation" dispatch in api/services.ts) — so a clinician opening/closing their
    // OWN consultation won't hear about it over the socket. Catch that case from this browser's
    // own successful API calls instead, so it's still instant for the person who just acted.
    const onOwnMutation = (e: Event) => {
      const detail = (e as CustomEvent).detail as { url?: string } | undefined;
      triggerRefresh(`own mutation (${detail?.url || "?"})`);
    };
    window.addEventListener("mb:cart-mutation", onOwnMutation);

    return () => {
      disposed = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      window.removeEventListener("mb:cart-mutation", onOwnMutation);
      socket.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, userId, accessToken]);

  return { buckets, refresh };
}
