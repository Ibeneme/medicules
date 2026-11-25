"use client";

import { useEffect, useState } from "react";
import { Settings2 } from "lucide-react";
import {
  BILLING_DEPARTMENTS, CURRENCIES_SUPPORTED_BY_PAYSTACK, DEPARTMENT_LABELS, saveBillingSettings,
  type BillingDepartment, type BillingSettings, type PaymentGatingSettings,
} from "@/api/slices";
import { useAccess } from "@/hooks/useAccess";
import { useBilling } from "@/hooks/useBilling";
import { ToggleSwitch } from "@/components/ui/items";
import { getCurrency } from "@/constants/currencies";
import {
  Alert, BillingPage, FormField, PrimaryButton, ReadOnlyNotice, SectionCard, SelectInput, TextInput,
} from "@/components/dashboard/billing/BillingUI";

/** Settings saved before this feature shipped won't have `paymentGating` yet — default it off. */
const DEFAULT_PAYMENT_GATING: PaymentGatingSettings = {
  enabled: false,
  mode: "soft",
  gatedDepartments: [],
  bypassRoles: [],
  emergencyAlwaysBypasses: true,
};

/**
 * Per-facility billing settings — each hospital (tenant) controls these independently.
 * Everyone with billing.view can read them; only billing.manage can change them.
 */
export default function BillingSettingsPage() {
  const { facilityId, billing, act } = useBilling();
  const { can } = useAccess();
  const canEdit = can("billing.manage");
  const { settings, saving } = billing;

  // start from the store when it already has the settings (no loading flash on revisits); the effect handles late arrival / refresh
  const withDefaults = (s: BillingSettings): BillingSettings => ({
    ...s,
    // settings saved before Payment Gating shipped won't have this yet
    paymentGating: s.paymentGating ?? DEFAULT_PAYMENT_GATING,
  });
  const [draft, setDraft] = useState<BillingSettings | null>(settings ? withDefaults(settings) : null);
  useEffect(() => {
    if (settings) setDraft(withDefaults(settings));
  }, [settings]);

  if (!draft || !settings) {
    return (
      <BillingPage title="Pay Point settings" icon={Settings2} loading loadingText="Loading settings...">
        <div />
      </BillingPage>
    );
  }

  const baseline = withDefaults(settings);
  const set = <K extends keyof BillingSettings>(k: K, v: BillingSettings[K]) => setDraft({ ...draft, [k]: v });
  const setGate = <K extends keyof PaymentGatingSettings>(k: K, v: PaymentGatingSettings[K]) =>
    setDraft({ ...draft, paymentGating: { ...draft.paymentGating, [k]: v } });
  const toggleGatedDepartment = (dep: BillingDepartment) =>
    setGate(
      "gatedDepartments",
      draft.paymentGating.gatedDepartments.includes(dep)
        ? draft.paymentGating.gatedDepartments.filter((d) => d !== dep)
        : [...draft.paymentGating.gatedDepartments, dep],
    );
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
  const pct = Number(draft.maxManualDiscountPercent);
  const pctOk = Number.isFinite(pct) && pct >= 0 && pct <= 100;
  const prefixOk = /^[A-Z0-9]{1,8}$/.test(draft.invoicePrefix);
  const valid = pctOk && prefixOk;

  const save = async () => {
    if (!valid) return;
    // send only what changed — the server validates each field and audits the before/after
    const payload = Object.fromEntries(
      (Object.keys(draft) as Array<keyof BillingSettings>)
        .filter((k) => JSON.stringify(draft[k]) !== JSON.stringify(baseline[k]))
        .map((k) => [k, draft[k]]),
    ) as Partial<BillingSettings>;
    await act(saveBillingSettings({ facilityId, payload }), "Pay Point settings saved");
  };

  const currencyOptions = CURRENCIES_SUPPORTED_BY_PAYSTACK.map((c) => ({ value: c, label: `${c} — ${getCurrency(c)?.name ?? c}` }));

  return (
    <BillingPage
      narrow
      title="Pay Point settings"
      icon={Settings2}
      description="How this facility charges and collects"
      actions={
        canEdit ? (
          <PrimaryButton onClick={save} disabled={!dirty || !valid || saving}>
            {saving ? "Saving…" : "Save changes"}
          </PrimaryButton>
        ) : undefined
      }
    >
      {!canEdit && <ReadOnlyNotice what="these settings" />}

      <SectionCard title="Payment methods" subtitle="Online payments need Paystack keys (see the Paystack tab).">
        <ToggleSwitch
          checked={draft.acceptCashPayments}
          onChange={(v) => canEdit && set("acceptCashPayments", v)}
          label="Accept cash at the cash point"
          description="Cashiers record the cash, then confirm it. Turn off to take online payments only."
        />
        {!draft.acceptCashPayments && (
          <Alert tone="warning">
            With cash off, patients can <b>only pay online</b>. Make sure Paystack keys are saved, otherwise nobody can pay. Cash
            payments already waiting for confirmation can&apos;t be confirmed until you turn this back on.
          </Alert>
        )}
      </SectionCard>

      <SectionCard title="Currency & invoices">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Pay Point currency" hint="Used on every invoice and sent to Paystack. Change it only before you start using Pay Point.">
            <SelectInput value={draft.currency} onChange={(v) => set("currency", v)} options={currencyOptions} disabled={!canEdit} />
          </FormField>
          <FormField label="Invoice number prefix" hint={prefixOk ? `Next invoices look like ${draft.invoicePrefix}-000123` : "1–8 capital letters or digits"}>
            <TextInput value={draft.invoicePrefix} upper maxLength={8} disabled={!canEdit} onChange={(e) => set("invoicePrefix", e.target.value)} />
          </FormField>
        </div>
      </SectionCard>

      <SectionCard title="Manual discounts" subtitle="Ad-hoc discounts a cashier can give on top of your discount rules. Staff also need the 'discount' permission.">
        <ToggleSwitch
          checked={draft.allowManualDiscount}
          onChange={(v) => canEdit && set("allowManualDiscount", v)}
          label="Allow manual discounts"
          description="Every manual discount needs a written reason and is recorded in the audit log."
        />
        <FormField label="Largest manual discount (% of the bill)" hint={pctOk ? undefined : "Enter a number from 0 to 100"}>
          <TextInput
            type="number"
            min={0}
            max={100}
            step="1"
            inputMode="decimal"
            value={Number.isNaN(pct) ? "" : draft.maxManualDiscountPercent}
            disabled={!canEdit || !draft.allowManualDiscount}
            onChange={(e) => set("maxManualDiscountPercent", e.target.value === "" ? NaN : Number(e.target.value))}
          />
        </FormField>
      </SectionCard>

      <SectionCard
        title="Payment gating (Pay Point Lobby)"
        subtitle="Require billing clearance before staff can start certain clinical actions for a patient with outstanding invoices."
      >
        <ToggleSwitch
          checked={draft.paymentGating.enabled}
          onChange={(v) => canEdit && setGate("enabled", v)}
          label="Enable payment gating"
          description="When off, clinical create-actions are never blocked, regardless of the settings below."
        />

        {draft.paymentGating.enabled && (
          <>
            <FormField label="Mode" hint="Hard blocks the action outright. Soft lets staff continue but flags the record as unresolved.">
              <div className="flex gap-2">
                {(["hard", "soft"] as const).map((m) => {
                  const on = draft.paymentGating.mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => setGate("mode", m)}
                      className="flex-1 rounded-2xl px-4 py-2.5 text-xs font-semibold capitalize transition disabled:opacity-50"
                      style={{ backgroundColor: on ? "var(--brand-primary, #29AB29)" : undefined, color: on ? "#fff" : undefined }}
                    >
                      {m === "hard" ? "Hard — block the action" : "Soft — allow, but flag it"}
                    </button>
                  );
                })}
              </div>
            </FormField>

            <FormField label="Gated departments" hint="Only these departments require billing clearance before staff can proceed.">
              <div className="flex flex-wrap gap-2">
                {BILLING_DEPARTMENTS.map((dep) => {
                  const on = draft.paymentGating.gatedDepartments.includes(dep);
                  return (
                    <button
                      key={dep}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleGatedDepartment(dep)}
                      className="rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-50"
                      style={{ backgroundColor: on ? "var(--brand-primary, #29AB29)" : "rgba(127,127,127,0.15)", color: on ? "#fff" : undefined }}
                      aria-pressed={on}
                    >
                      {DEPARTMENT_LABELS[dep]}
                    </button>
                  );
                })}
              </div>
            </FormField>

            <FormField label="Roles that always bypass the gate" hint="Comma-separated role names (e.g. super_admin, billing_manager). These roles are never blocked.">
              <TextInput
                value={draft.paymentGating.bypassRoles.join(", ")}
                disabled={!canEdit}
                placeholder="e.g. super_admin, billing_manager"
                onChange={(e) =>
                  setGate(
                    "bypassRoles",
                    e.target.value.split(",").map((r) => r.trim()).filter(Boolean),
                  )
                }
              />
            </FormField>

            <ToggleSwitch
              checked={draft.paymentGating.emergencyAlwaysBypasses}
              onChange={(v) => canEdit && setGate("emergencyAlwaysBypasses", v)}
              label="Emergency always bypasses the gate"
              description="Recommended — keeps the emergency department unblocked even if it's in the gated-departments list above."
            />
            {!draft.paymentGating.emergencyAlwaysBypasses && (
              <Alert tone="warning">
                Turning this off means emergency registrations can be blocked by unpaid bills. Most hospitals keep this on.
              </Alert>
            )}
          </>
        )}
      </SectionCard>
    </BillingPage>
  );
}
