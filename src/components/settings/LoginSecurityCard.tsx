"use client";

import { useEffect, useState } from "react";
import api, { getErrorMessage } from "@/api/services";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useToast } from "@/contexts/toast-context";
import { useCompanyFeatures } from "@/hooks/useCompanyFeatures";
import { ToggleSwitch } from "@/components/ui/items";
import { Select } from "@/components/ui/pickers";
import { SectionCard } from "@/components/dashboard/billing/BillingUI";

/* Tenant admin: login lock-out policy (default 5 tries → locked 1 hour) and optional modules. */
export function LoginSecurityCard() {
  const { facilityId } = useFacilityId();
  const { showToast } = useToast();
  const [v, setV] = useState<{ maxAttempts: number; lockMinutes: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const { features, setFeature } = useCompanyFeatures();

  useEffect(() => {
    if (!facilityId) return;
    api
      .get(`/companies/${facilityId}/security/login`)
      .then((r) => setV({ maxAttempts: r.data.data.maxAttempts, lockMinutes: r.data.data.lockMinutes }))
      .catch(() => setV({ maxAttempts: 5, lockMinutes: 60 }));
  }, [facilityId]);

  async function save() {
    if (!v || !facilityId) return;
    setSaving(true);
    try {
      await api.put(`/companies/${facilityId}/security/login`, v);
      showToast("Sign-in lock-out updated", "success");
    } catch (e) {
      showToast(getErrorMessage(e, "Could not save"), "error");
    } finally {
      setSaving(false);
    }
  }

  const minutes = [5, 15, 30, 60, 120, 240, 720, 1440];
  const label = (m: number) => (m < 60 ? `${m} minutes` : m === 60 ? "1 hour (default)" : `${m / 60} hours`);

  return (
    <>
      <SectionCard title="Sign-in lock-out" subtitle="After too many wrong passwords, the account is locked for a while. Default: 5 tries, then 1 hour.">
        {v && (
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Select
              label="Wrong tries allowed"
              value={String(v.maxAttempts)}
              onChange={(x) => setV({ ...v, maxAttempts: Number(x) })}
              options={[3, 4, 5, 6, 8, 10, 15, 20].map((n) => ({ value: String(n), label: n === 5 ? "5 (default)" : String(n) }))}
            />
            <Select label="Locked for" value={String(v.lockMinutes)} onChange={(x) => setV({ ...v, lockMinutes: Number(x) })} options={minutes.map((m) => ({ value: String(m), label: label(m) }))} />
            <button onClick={save} disabled={saving} className="h-[42px] rounded-2xl bg-neutral-900 px-5 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-neutral-900">
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        )}
      </SectionCard>
      <SectionCard title="Optional modules" subtitle="Switch extra features on or off for the whole clinic.">
        <ToggleSwitch
          checked={!!features?.hmo}
          onChange={(on: boolean) =>
            setFeature("hmo", on)
              .then(() => showToast(on ? "HMO & Insurance turned on" : "HMO & Insurance turned off", "success"))
              .catch((e) => showToast(getErrorMessage(e, "Could not change it"), "error"))
          }
          label="HMO & Insurance"
          description="Enrollees, PA codes and claims. When off, Front Desk only offers cash and the HMO pages are hidden."
        />
      </SectionCard>
    </>
  );
}
