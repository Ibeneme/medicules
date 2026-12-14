"use client";

import { useEffect } from "react";
import { io, type Socket } from "socket.io-client";
import { useAppDispatch } from "@/api/hooks";
import { API_CONFIG } from "@/api/config";
import { getAccessToken } from "@/api/services";
import { fetchVisitQueue, queueVisitUpdated, type VisitStatus } from "@/api/slices/visitsSlice";

/**
 * Subscribes to the tenant's live queue board (default namespace, room
 * `tenant:{companyId}:queue`). The server verifies the JWT on the handshake and
 * only joins the caller to its own company's room. On any queue event we refetch
 * the board (authoritative) and apply the lightweight visit-status patch.
 */
export function useQueueSocket(facilityId: string | undefined, departmentId?: string) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!facilityId) return;
    const token = getAccessToken();
    const socket: Socket = io(API_CONFIG.BASE_URL, {
      auth: { token: token || "" },
      transports: ["websocket", "polling"],
      reconnectionDelayMax: 10_000,
    });

    const refetch = () => void dispatch(fetchVisitQueue({ facilityId, departmentId }));

    socket.on("connect", () => {
      socket.emit("queue:join");
      refetch();
    });
    socket.on("queue:checked_in", () => {
      // bump the live tick so doctor/department boards refetch too
      dispatch(queueVisitUpdated({ visitId: "", status: "checked_in" }));
      refetch();
    });
    socket.on("queue:visit_updated", (p: { visitId: string; status: VisitStatus }) => {
      dispatch(queueVisitUpdated(p));
      refetch();
    });

    return () => {
      socket.emit("queue:leave");
      socket.disconnect();
    };
  }, [facilityId, departmentId, dispatch]);
}
