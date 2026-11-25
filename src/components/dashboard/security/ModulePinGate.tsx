"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { fetchModulePinSettings, verifyModulePin } from "@/api/slices";
import { useSecurity } from "@/hooks/useSecurity";
import { Alert, FormField, GhostButton, PrimaryButton, SectionCard, TextInput } from "@/components/dashboard/billing/BillingUI";

/**
 * Reusable "enter module PIN/password" gate. Wrap any protected module's page/section with it:
 *
 *   <ModulePinGate module="pharmacy">{children}</ModulePinGate>
 *
 * It calls POST /companies/:id/security/module-pin/verify once per mount and caches a pass for the
 * session (so the user isn't re-prompted on every navigation within the same module during one tab
 * session) — the server is still the source of truth and logs every attempt either way.
 *
 * NOTE (see PAYPOINT-SECURITY-REPORT.md): this component is built and works standalone, but is only
 * wired into the Pay Point / billing area in this pass. Wiring it in front of every other clinical
 * module's pages is a follow-up — see the report for why.
 */
export default function ModulePinGate({ module, children }: { module: string; children: ReactNode }) {
  const { facilityId, security, act, dispatch } = useSecurity();
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [passed, setPassed] = useState(false);
  const [checked, setChecked] = useState(false);

  const sessionKey = facilityId ? `module_pin_passed:${facilityId}:${module}` : null;

  useEffect(() => {
    if (!facilityId) return;
    dispatch(fetchModulePinSettings({ facilityId }));
    if (sessionKey && typeof window !== "undefined" && window.sessionStorage.getItem(sessionKey) === "1") {
      setPassed(true);
    }
    setChecked(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, module]);

  if (!checked) return null;

  // Feature off company-wide: nothing to gate.
  if (security.modulePinSettings && !security.modulePinSettings.enabled) return <>{children}</>;
  if (passed) return <>{children}</>;

  return (
    <SectionCard
      title={`Enter your PIN/password for ${module}`}
      subtitle="This module requires a PIN and/or password before you can continue."
      right={<Lock size={18} className="opacity-50" />}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="PIN">
          <TextInput value={pin} onChange={(e: any) => setPin(e.target.value)} placeholder="••••" maxLength={8} inputMode="numeric" />
        </FormField>
        <FormField label="Password">
          <TextInput type="password" value={password} onChange={(e: any) => setPassword(e.target.value)} placeholder="••••••••" />
        </FormField>
      </div>
      <PrimaryButton
        disabled={!facilityId || (!pin.trim() && !password.trim())}
        onClick={async () => {
          if (!facilityId) return;
          const result = await act(
            verifyModulePin({ facilityId, module, pin: pin.trim() || undefined, password: password.trim() || undefined }),
          );
          if (result?.ok) {
            setPassed(true);
            if (sessionKey && typeof window !== "undefined") window.sessionStorage.setItem(sessionKey, "1");
          }
        }}
      >
        Unlock
      </PrimaryButton>
      <GhostButton onClick={() => { setPin(""); setPassword(""); }}>Clear</GhostButton>
      <Alert tone="info">Every attempt — successful or not — is recorded in the module-access audit log.</Alert>
    </SectionCard>
  );
}
