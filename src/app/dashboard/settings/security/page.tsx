"use client";

import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import {
  adminBulkSetModulePin, adminResetModulePin, adminSetModulePin,
  fetchModulePinSettings, fetchProtectableModules, saveModulePinSettings,
} from "@/api/slices";
import { useSecurity } from "@/hooks/useSecurity";
import {
  Alert, BillingPage, FormField, GhostButton, PrimaryButton, SectionCard, SelectInput, TextInput,
} from "@/components/dashboard/billing/BillingUI";
import { ToggleSwitch } from "@/components/ui/items";
import { LoginSecurityCard } from "@/components/settings/LoginSecurityCard";

export default function SecuritySettingsPage() {
  const { facilityId, security, act, dispatch } = useSecurity();
  const settings = security.modulePinSettings;
  const modules = security.protectableModules;

  useEffect(() => {
    if (!facilityId) return;
    dispatch(fetchModulePinSettings({ facilityId }));
    dispatch(fetchProtectableModules({ facilityId }));
  }, [dispatch, facilityId]);

  const [staffUserId, setStaffUserId] = useState("");
  const [module, setModule] = useState("");
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [bulkMode, setBulkMode] = useState(false);

  return (
    <BillingPage
      narrow
      title="Module PIN/password security"
      icon={ShieldCheck}
      description="Company-wide master toggle plus per-staff, per-module PIN/password assignment"
      loading={!settings}
      loadingText="Loading security settings..."
      hideTabs
    >
      <LoginSecurityCard />
      {settings && (
        <>
          <SectionCard title="Master toggle" subtitle="Turn module PIN/password security on or off for the whole facility.">
            <div className="flex items-center justify-between">
              <span className="text-sm">Require a PIN/password to enter protected modules</span>
              <ToggleSwitch
                checked={settings.enabled}
                onChange={(v: boolean) =>
                  act(saveModulePinSettings({ facilityId, enabled: v }), v ? "Module PIN security turned ON" : "Module PIN security turned OFF")
                }
              />
            </div>
            <FormField label="Who can set up credentials" hint="Admin: only an admin sets PINs/passwords for staff. Self: staff can also set their own (OTP-verified).">
              <SelectInput
                value={settings.setupMode}
                onChange={(v) => act(saveModulePinSettings({ facilityId, setupMode: v as "admin" | "self" }), "Setup mode updated")}
                options={[{ value: "admin", label: "Admin sets directly" }, { value: "self", label: "Staff may self-set (OTP-verified)" }]}
              />
            </FormField>
          </SectionCard>

          <SectionCard
            title="Assign a staff member's PIN/password"
            subtitle="Admin-only. Set one module at a time, or apply the same credential to every protectable module at once."
            right={<KeyRound size={18} className="opacity-50" />}
          >
            <Alert tone="info">
              Enter the staff member's user id (from Staff Management). A future revision can swap this for a name search —
              the mechanism here is the priority for this pass.
            </Alert>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Staff user id">
                <TextInput value={staffUserId} onChange={(e: any) => setStaffUserId(e.target.value)} placeholder="Mongo user id" />
              </FormField>
              {!bulkMode && (
                <FormField label="Module" hint="Must be one of the protectable modules listed below.">
                  <SelectInput
                    value={module}
                    onChange={setModule}
                    options={[{ value: "", label: "Select a module" }, ...modules.map((m) => ({ value: m, label: m }))]}
                  />
                </FormField>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="PIN (4-8 digits)">
                <TextInput value={pin} onChange={(e: any) => setPin(e.target.value)} placeholder="1234" maxLength={8} inputMode="numeric" />
              </FormField>
              <FormField label="Password (optional, 6+ chars)">
                <TextInput type="password" value={password} onChange={(e: any) => setPassword(e.target.value)} placeholder="Leave blank to skip" />
              </FormField>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <input id="bulk" type="checkbox" checked={bulkMode} onChange={(e) => setBulkMode(e.target.checked)} />
              <label htmlFor="bulk">Apply across every protectable module (bulk) instead of just one</label>
            </div>
            <div className="flex flex-wrap gap-2">
              <PrimaryButton
                disabled={!staffUserId.trim() || (!pin.trim() && !password.trim()) || (!bulkMode && !module)}
                onClick={async () => {
                  if (!facilityId) return;
                  if (bulkMode) {
                    const res = await act(
                      adminBulkSetModulePin({ facilityId, userId: staffUserId.trim(), pin: pin.trim() || undefined, password: password.trim() || undefined }),
                      "Applied to every protectable module",
                    );
                    if (res) { setPin(""); setPassword(""); }
                  } else {
                    const res = await act(
                      adminSetModulePin({ facilityId, userId: staffUserId.trim(), module, pin: pin.trim() || undefined, password: password.trim() || undefined }),
                      "Credential set",
                    );
                    if (res) { setPin(""); setPassword(""); }
                  }
                }}
              >
                {bulkMode ? "Apply to all modules" : "Set credential"}
              </PrimaryButton>
              <GhostButton
                danger
                disabled={!staffUserId.trim()}
                onClick={() =>
                  act(
                    adminResetModulePin({ facilityId, userId: staffUserId.trim(), module: bulkMode ? undefined : module || undefined }),
                    "Credential(s) reset",
                  )
                }
              >
                Reset {bulkMode || !module ? "all modules" : `"${module}"`} for this staff member
              </GhostButton>
            </div>
          </SectionCard>

          <SectionCard title="Protectable modules" subtitle="The module set this feature can gate — mirrors every module guarded elsewhere in the app.">
            <div className="flex flex-wrap gap-1.5">
              {modules.map((m) => (
                <span key={m} className="rounded-full px-2.5 py-1 text-[11px]" style={{ backgroundColor: "rgba(127,127,127,0.15)" }}>
                  {m}
                </span>
              ))}
            </div>
          </SectionCard>
        </>
      )}
    </BillingPage>
  );
}
