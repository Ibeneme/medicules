"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ShieldCheck, Timer } from "lucide-react";
import { confirmPaypointOtp, requestPaypointOtp } from "@/api/slices";
import { useSecurity } from "@/hooks/useSecurity";
import { Alert, FormField, GhostButton, PrimaryButton, SectionCard, TextInput, useBillingUI } from "@/components/dashboard/billing/BillingUI";

function msLeft(expiresAt?: string | null) {
  if (!expiresAt) return 0;
  return Math.max(0, new Date(expiresAt).getTime() - Date.now());
}

function fmtCountdown(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

/**
 * Guards the Pay Point / Paystack gateway-key section behind an email OTP. Once confirmed, a 3-hour
 * access grant (stored in sessionStorage, see api/slices/securitySlice.ts) is attached to every
 * gateway-key write/test request automatically. When the grant lapses, the gate re-prompts for a new
 * OTP — it doesn't silently fail, the write just comes back 401 PAYPOINT_GRANT_REQUIRED/INVALID.
 */
export default function PaypointOtpGate({ children }: { children: ReactNode }) {
  const { ui } = useBillingUI();
  const { facilityId, security, act } = useSecurity();
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const grant = security.paypointGrant;
  const remaining = grant ? msLeft(grant.expiresAt) - 0 : 0;
  const unlocked = !!grant && remaining > 0;

  // force a re-render tick every second via `now` without needing it directly
  void now;

  if (unlocked) {
    return (
      <div className="space-y-4">
        <div
          className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold"
          style={{ backgroundColor: "rgba(22,163,74,0.12)", color: "#16a34a" }}
        >
          <ShieldCheck size={14} /> Pay Point access unlocked — expires in {fmtCountdown(msLeft(grant!.expiresAt))}
        </div>
        {children}
      </div>
    );
  }

  return (
    <SectionCard
      title="Confirm your identity to manage Pay Point keys"
      subtitle="Paystack key setup/changes are locked behind a one-time email code. Confirming unlocks this section for 3 hours; everyone in the facility is alerted when keys are unlocked or changed."
      right={<Timer size={18} className="opacity-50" />}
    >
      <Alert tone="info">A 6-digit code will be emailed to your account. Enter it below to unlock gateway-key setup for 3 hours.</Alert>
      <div className="flex flex-wrap items-end gap-3">
        <GhostButton
          onClick={async () => {
            if (!facilityId) return;
            const res = await act(requestPaypointOtp({ facilityId }), "Code sent — check your email");
            if (res) setSent(true);
          }}
        >
          {sent ? "Resend code" : "Send code"}
        </GhostButton>
        <FormField label="6-digit code">
          <TextInput value={code} onChange={(e: any) => setCode(e.target.value)} placeholder="123456" maxLength={10} />
        </FormField>
        <PrimaryButton
          disabled={!code.trim() || !facilityId}
          onClick={async () => {
            if (!facilityId) return;
            const res = await act(confirmPaypointOtp({ facilityId, code: code.trim() }), "Pay Point access unlocked");
            if (res) setCode("");
          }}
        >
          Confirm &amp; unlock
        </PrimaryButton>
      </div>
      <p className="text-[11px]" style={{ color: ui.text, opacity: 0.6 }}>
        Didn&apos;t get it? Check spam, or request a new code — each code expires in 15 minutes.
      </p>
    </SectionCard>
  );
}
