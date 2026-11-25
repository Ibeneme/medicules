"use client";

import { useCallback, useEffect } from "react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useToast } from "@/contexts/toast-context";
import { hydratePaypointGrant, readStoredPaypointGrant } from "@/api/slices";

/**
 * Pay Point security helper (same shape as useBilling): active facility, the security slice, and an
 * `act` wrapper that dispatches a thunk, unwraps it and shows a toast on failure (and on success when
 * you pass a message).
 */
export function useSecurity() {
  const dispatch = useAppDispatch();
  const { facilityId, hasFacility } = useFacilityId();
  const security = useAppSelector((s) => s.security);
  const { showToast } = useToast();

  // Rehydrate the 3h Pay Point grant from sessionStorage on first mount / facility change, so a page
  // refresh while inside the gateway-key window doesn't force a fresh OTP unnecessarily.
  useEffect(() => {
    if (!facilityId) return;
    dispatch(hydratePaypointGrant(readStoredPaypointGrant(facilityId)));
  }, [dispatch, facilityId]);

  const act = useCallback(
    async <T = any>(action: any, successMessage?: string): Promise<T | null> => {
      try {
        const res = await dispatch(action).unwrap();
        if (successMessage) showToast(successMessage, "success");
        return (res?.data ?? true) as T;
      } catch (e) {
        showToast(typeof e === "string" ? e : "Something went wrong", "error");
        return null;
      }
    },
    [dispatch, showToast],
  );

  return { dispatch, facilityId, hasFacility, security, act, showToast };
}

export default useSecurity;
