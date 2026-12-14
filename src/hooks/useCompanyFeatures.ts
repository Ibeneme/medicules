"use client";

import { useCallback, useEffect, useState } from "react";
import api from "@/api/services";
import { useFacilityId } from "@/hooks/useFacilityId";

/* Optional modules a clinic admin switches on (HMO & Insurance is off until they do).
   Cached per clinic; every screen re-reads when "mb:features" fires after a change. */

export type CompanyFeatures = { hmo: boolean };
const cache = new Map<string, CompanyFeatures>();

export function useCompanyFeatures() {
  const { facilityId } = useFacilityId();
  const [features, setFeatures] = useState<CompanyFeatures | null>(facilityId ? cache.get(facilityId) ?? null : null);

  const load = useCallback(() => {
    if (!facilityId) return;
    api
      .get(`/companies/${facilityId}/features`)
      .then((r) => {
        cache.set(facilityId, r.data.data);
        setFeatures(r.data.data);
      })
      .catch(() => setFeatures((f) => f ?? { hmo: false }));
  }, [facilityId]);

  useEffect(() => {
    load();
    window.addEventListener("mb:features", load);
    return () => window.removeEventListener("mb:features", load);
  }, [load]);

  const setFeature = useCallback(
    async (key: keyof CompanyFeatures, on: boolean) => {
      if (!facilityId) return;
      const r = await api.put(`/companies/${facilityId}/features`, { [key]: on });
      cache.set(facilityId, r.data.data);
      setFeatures(r.data.data);
      window.dispatchEvent(new Event("mb:features"));
    },
    [facilityId],
  );

  return { features, setFeature, loading: !features };
}
