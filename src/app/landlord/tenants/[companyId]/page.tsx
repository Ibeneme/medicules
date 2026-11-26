"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useParams } from "next/navigation";
import {
  ShieldAlert,
  ShieldCheck,
  Eye,
  KeyRound,
  LogOut,
  Lock,
  Unlock,
  Download,
  Gift,
  Building2,
  Users,
  HeartPulse,
  X,
} from "lucide-react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useTheme } from "@/contexts/theme-context";

type Detail = {
  company: {
    _id: string;
    name: string;
    email?: string;
    facilityType: string;
    isSuspended: boolean;
    suspendedReason?: string;
  };
  branches: {
    id: string;
    name: string;
    code: string;
    isActive: boolean;
    staffCount: number;
  }[];
  subscription: {
    planCode: string;
    status: string;
    trialDays: number;
    graceDays: number;
    readOnlyDays: number;
  } | null;
  lifecycleStatus: string;
  totals: { staff: number; patients: number };
  staff: {
    id: string;
    name: string;
    email: string;
    role: string;
    lastLoginAt?: string;
    isLocked: boolean;
  }[];
};

type PromptState = {
  title: string;
  message: string;
  placeholder?: string;
  initialValue?: string;
  confirmLabel?: string;
  tone?: "danger" | "default";
  onSubmit: (value: string) => void;
} | null;

const STATUS_BADGE: Record<string, { bg: string; text: string }> = {
  trialing: { bg: "rgba(59,130,246,0.14)", text: "#2563eb" },
  active: { bg: "rgba(34,197,94,0.14)", text: "#16a34a" },
  grace_period: { bg: "rgba(245,158,11,0.16)", text: "#d97706" },
  read_only: { bg: "rgba(107,114,128,0.16)", text: "#4b5563" },
  purged: { bg: "rgba(107,114,128,0.16)", text: "#4b5563" },
  suspended: { bg: "rgba(239,68,68,0.16)", text: "#dc2626" },
};

function StatusPill({ status }: { status: string }) {
  const tone = STATUS_BADGE[status] ?? {
    bg: "rgba(107,114,128,0.16)",
    text: "#4b5563",
  };
  return (
    <span
      className="inline-flex items-center rounded-full px-3 py-1 text-xs font-medium capitalize"
      style={{ backgroundColor: tone.bg, color: tone.text }}
    >
      {status.replace("_", " ")}
    </span>
  );
}

function GhostButton({ colors, onClick, disabled, children }: any) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className="rounded-xl px-4 py-2 text-sm font-medium transition disabled:opacity-50"
      style={{ backgroundColor: colors.shadeBgSecond, color: colors.text }}
    >
      {children}
    </button>
  );
}

function DangerButton({ onClick, disabled, children }: any) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className="rounded-xl px-4 py-2 text-sm font-medium transition disabled:opacity-50"
      style={{ backgroundColor: "rgba(239,68,68,0.12)", color: "#dc2626" }}
    >
      {children}
    </button>
  );
}

function PrimaryButton({ colors, onClick, disabled, children }: any) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className="rounded-xl px-4 py-2 text-sm font-medium transition disabled:opacity-50"
      style={{ backgroundColor: colors.primary, color: colors.invertedText }}
    >
      {children}
    </button>
  );
}

function PromptModal({
  colors,
  state,
  busy,
  onCancel,
}: {
  colors: ReturnType<typeof useTheme>["colors"];
  state: PromptState;
  busy: boolean;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(state?.initialValue ?? "");

  useEffect(() => setValue(state?.initialValue ?? ""), [state]);

  if (!state) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0"
        style={{ backgroundColor: "rgba(0,0,0,0.55)" }}
        onClick={() => !busy && onCancel()}
      />
      <div
        className="relative w-full max-w-sm rounded-2xl p-6"
        style={{
          backgroundColor: colors.bg,
          border: `1px solid ${colors.border}`,
        }}
      >
        <button
          onClick={onCancel}
          className="absolute right-4 top-4"
          style={{ color: colors.text, opacity: 0.5 }}
        >
          <X size={16} />
        </button>
        <h3
          className="mb-1 text-base font-semibold"
          style={{ color: colors.text }}
        >
          {state.title}
        </h3>
        <p
          className="mb-4 text-sm"
          style={{ color: colors.text, opacity: 0.6 }}
        >
          {state.message}
        </p>
        <input
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={state.placeholder}
          className="mb-4 w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
          style={{ backgroundColor: colors.shadeBgSecond, color: colors.text }}
        />
        <div className="flex justify-end gap-2">
          <GhostButton colors={colors} onClick={onCancel} disabled={busy}>
            Cancel
          </GhostButton>
          {state.tone === "danger" ? (
            <DangerButton
              onClick={() => state.onSubmit(value)}
              disabled={busy || !value.trim()}
            >
              {state.confirmLabel ?? "Confirm"}
            </DangerButton>
          ) : (
            <PrimaryButton
              colors={colors}
              onClick={() => state.onSubmit(value)}
              disabled={busy}
            >
              {state.confirmLabel ?? "Save"}
            </PrimaryButton>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ colors, label, value, icon: Icon }: any) {
  return (
    <div
      className="rounded-2xl p-5"
      style={{
        backgroundColor: colors.bg,
        border: `1px solid ${colors.border}`,
      }}
    >
      <div className="mb-3 flex items-center justify-between">
        <span
          className="text-xs font-medium uppercase tracking-wide"
          style={{ color: colors.text, opacity: 0.5 }}
        >
          {label}
        </span>
        <Icon size={15} style={{ color: colors.primary }} />
      </div>
      <div className="text-2xl font-bold" style={{ color: colors.text }}>
        {value}
      </div>
    </div>
  );
}

function TenantDetailContent() {
  const { colors } = useTheme();
  const { companyId } = useParams<{ companyId: string }>();
  const [data, setData] = useState<Detail | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [activeImpersonation, setActiveImpersonation] = useState<{
    jti?: string;
    email: string;
  } | null>(null);
  const [prompt, setPrompt] = useState<PromptState>(null);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overridePlanCode, setOverridePlanCode] = useState("");
  const [overrideReason, setOverrideReason] = useState("");

  const load = useCallback(() => {
    if (!companyId) return;
    landlordApi
      .get(`/tenants/${companyId}`)
      .then((res) => setData(res.data.data));
  }, [companyId]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(fn: () => Promise<any>, successMsg: string) {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg(successMsg);
      load();
    } catch (err: any) {
      setMsg(err?.response?.data?.message || "Action failed");
    } finally {
      setBusy(false);
    }
  }

  if (!data)
    return (
      <div
        className="flex min-h-[200px] items-center justify-center text-sm"
        style={{ color: colors.text, opacity: 0.5 }}
      >
        Loading…
      </div>
    );

  const { company, branches, subscription, lifecycleStatus, totals, staff } =
    data;
  const canImpersonate =
    lifecycleStatus === "read_only" ||
    lifecycleStatus === "purged" ||
    lifecycleStatus === "suspended";

  return (
    <div
      className="min-h-screen p-4 md:p-6"
      style={{ backgroundColor: colors.shadeBgSecond }}
    >
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: colors.text }}>
              {company.name}
            </h1>
            <div
              className="text-sm"
              style={{ color: colors.text, opacity: 0.5 }}
            >
              {company.email} · {company.facilityType}
            </div>
          </div>
          <StatusPill status={lifecycleStatus} />
        </div>

        {msg && (
          <div
            className="rounded-2xl px-4 py-3 text-sm"
            style={{
              backgroundColor: colors.bg,
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          >
            {msg}
          </div>
        )}

        <div className="grid grid-cols-3 gap-4">
          <StatCard
            colors={colors}
            label="Branches"
            value={branches.length}
            icon={Building2}
          />
          <StatCard
            colors={colors}
            label="Staff"
            value={totals.staff}
            icon={Users}
          />
          <StatCard
            colors={colors}
            label="Patients"
            value={totals.patients}
            icon={HeartPulse}
          />
        </div>

        <section>
          <h2
            className="mb-3 text-xs font-semibold uppercase tracking-wide"
            style={{ color: colors.text, opacity: 0.5 }}
          >
            Actions
          </h2>
          <div className="flex flex-wrap gap-2">
            {company.isSuspended ? (
              <GhostButton
                colors={colors}
                disabled={busy}
                onClick={() =>
                  act(
                    () => landlordApi.post(`/tenants/${companyId}/unsuspend`),
                    "Tenant unsuspended",
                  )
                }
              >
                <span className="flex items-center gap-2">
                  <ShieldCheck size={14} /> Unsuspend
                </span>
              </GhostButton>
            ) : (
              <DangerButton
                disabled={busy}
                onClick={() =>
                  setPrompt({
                    title: "Suspend tenant",
                    message: `Give a reason for suspending ${company.name}. This is recorded in the audit log.`,
                    placeholder: "e.g. Non-payment, abuse report…",
                    tone: "danger",
                    confirmLabel: "Suspend",
                    onSubmit: (reason) => {
                      setPrompt(null);
                      act(
                        () =>
                          landlordApi.post(`/tenants/${companyId}/suspend`, {
                            reason,
                          }),
                        "Tenant suspended",
                      );
                    },
                  })
                }
              >
                <span className="flex items-center gap-2">
                  <ShieldAlert size={14} /> Suspend
                </span>
              </DangerButton>
            )}

            <GhostButton
              colors={colors}
              disabled={busy}
              onClick={() =>
                setPrompt({
                  title: "Adjust trial days",
                  message: "Extend trial by how many total trial days?",
                  placeholder: "e.g. 14",
                  initialValue: String(subscription?.trialDays ?? 7),
                  confirmLabel: "Save",
                  onSubmit: (days) => {
                    setPrompt(null);
                    if (!days) return;
                    act(
                      () =>
                        landlordApi.patch(
                          `/tenants/${companyId}/lifecycle-days`,
                          { trialDays: Number(days) },
                        ),
                      "Trial days updated",
                    );
                  },
                })
              }
            >
              Adjust trial days
            </GhostButton>

            <GhostButton
              colors={colors}
              disabled={busy}
              onClick={() =>
                setPrompt({
                  title: "Adjust grace period days",
                  message:
                    "Full-access grace period after a PAID period lapses (days). Only applies to returning subscribers who have paid before — a tenant who has never paid gets straight to read-only when their trial ends, regardless of this value:",
                  placeholder: "e.g. 14",
                  initialValue: String(subscription?.graceDays ?? 14),
                  confirmLabel: "Save",
                  onSubmit: (days) => {
                    setPrompt(null);
                    if (!days) return;
                    act(
                      () =>
                        landlordApi.patch(
                          `/tenants/${companyId}/lifecycle-days`,
                          { graceDays: Number(days) },
                        ),
                      "Grace period days updated",
                    );
                  },
                })
              }
            >
              Adjust grace period
            </GhostButton>

            <GhostButton
              colors={colors}
              disabled={busy}
              onClick={() =>
                setPrompt({
                  title: "Adjust read-only window",
                  message:
                    "Read-only window before permanent data purge (days):",
                  placeholder: "e.g. 30",
                  initialValue: String(subscription?.readOnlyDays ?? 30),
                  confirmLabel: "Save",
                  onSubmit: (days) => {
                    setPrompt(null);
                    if (!days) return;
                    act(
                      () =>
                        landlordApi.patch(
                          `/tenants/${companyId}/lifecycle-days`,
                          { readOnlyDays: Number(days) },
                        ),
                      "Read-only window updated",
                    );
                  },
                })
              }
            >
              Adjust read-only window
            </GhostButton>

            <GhostButton
              colors={colors}
              disabled={busy}
              onClick={() => {
                setOverridePlanCode(subscription?.planCode || "growth");
                setOverrideReason("");
                setOverrideOpen(true);
              }}
            >
              <span className="flex items-center gap-2">
                <Gift size={14} /> Comp / override plan
              </span>
            </GhostButton>

            <GhostButton
              colors={colors}
              disabled={busy || !canImpersonate || !!activeImpersonation}
              onClick={() =>
                setPrompt({
                  title: "View as tenant",
                  message:
                    "Reason for viewing as this tenant (required, audited):",
                  placeholder: "e.g. Investigating support ticket #1234",
                  confirmLabel: "Start session",
                  onSubmit: async (reason) => {
                    setPrompt(null);
                    if (!reason) return;
                    setBusy(true);
                    setMsg(null);
                    try {
                      const res = await landlordApi.post(
                        `/tenants/${companyId}/impersonate`,
                        { reason },
                      );
                      const viewingAs = res.data.data.viewingAs;
                      setActiveImpersonation({
                        jti: res.data.data.jti,
                        email: viewingAs.email,
                      });
                      setMsg(
                        `View-as token issued for ${viewingAs.email}. Expires in 30 minutes.`,
                      );
                      load();
                    } catch (err: any) {
                      setMsg(err?.response?.data?.message || "Action failed");
                    } finally {
                      setBusy(false);
                    }
                  },
                })
              }
            >
              <span className="flex items-center gap-2">
                <Eye size={14} /> View as tenant
              </span>
            </GhostButton>

            {activeImpersonation && (
              <DangerButton
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    await landlordApi.post(
                      `/tenants/${companyId}/impersonate/end`,
                      { jti: activeImpersonation.jti },
                    );
                    setActiveImpersonation(null);
                  }, "Impersonation session ended")
                }
              >
                <span className="flex items-center gap-2">
                  <LogOut size={14} /> End session ({activeImpersonation.email})
                </span>
              </DangerButton>
            )}

            <GhostButton
              colors={colors}
              disabled={busy}
              onClick={() =>
                act(
                  () => landlordApi.get(`/tenants/${companyId}/export`),
                  "Export generated (check downloads/response)",
                )
              }
            >
              <span className="flex items-center gap-2">
                <Download size={14} /> Export tenant data
              </span>
            </GhostButton>
          </div>
        </section>

        <section>
          <h2
            className="mb-3 text-xs font-semibold uppercase tracking-wide"
            style={{ color: colors.text, opacity: 0.5 }}
          >
            Branches
          </h2>
          <div
            className="overflow-hidden rounded-2xl"
            style={{
              backgroundColor: colors.bg,
              border: `1px solid ${colors.border}`,
            }}
          >
            <table className="w-full text-sm">
              <thead>
                <tr
                  style={{
                    borderBottom: `1px solid ${colors.border}`,
                    color: colors.text,
                    opacity: 0.45,
                  }}
                >
                  <th className="px-4 py-3 text-left font-medium">Name</th>
                  <th className="px-4 py-3 text-left font-medium">Code</th>
                  <th className="px-4 py-3 text-left font-medium">Staff</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-left font-medium" />
                </tr>
              </thead>
              <tbody>
                {branches.map((b) => (
                  <tr
                    key={b.id}
                    style={{ borderBottom: `1px solid ${colors.border}` }}
                  >
                    <td className="px-4 py-2.5" style={{ color: colors.text }}>
                      {b.name}
                    </td>
                    <td
                      className="px-4 py-2.5"
                      style={{ color: colors.text, opacity: 0.6 }}
                    >
                      {b.code}
                    </td>
                    <td className="px-4 py-2.5" style={{ color: colors.text }}>
                      {b.staffCount}
                    </td>
                    <td className="px-4 py-2.5" style={{ color: colors.text }}>
                      {b.isActive ? "Active" : "Disabled"}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        disabled={busy}
                        onClick={() =>
                          act(
                            () =>
                              landlordApi.patch(
                                `/tenants/${companyId}/branches/${b.id}`,
                                { isActive: !b.isActive },
                              ),
                            "Branch updated",
                          )
                        }
                        className="text-xs font-semibold"
                        style={{ color: colors.primary }}
                      >
                        {b.isActive ? "Disable" : "Enable"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2
            className="mb-3 text-xs font-semibold uppercase tracking-wide"
            style={{ color: colors.text, opacity: 0.5 }}
          >
            Staff accounts
          </h2>
          <div
            className="overflow-hidden rounded-2xl"
            style={{
              backgroundColor: colors.bg,
              border: `1px solid ${colors.border}`,
            }}
          >
            <table className="w-full text-sm">
              <thead>
                <tr
                  style={{
                    borderBottom: `1px solid ${colors.border}`,
                    color: colors.text,
                    opacity: 0.45,
                  }}
                >
                  <th className="px-4 py-3 text-left font-medium">Name</th>
                  <th className="px-4 py-3 text-left font-medium">Role</th>
                  <th className="px-4 py-3 text-left font-medium">
                    Last login
                  </th>
                  <th className="px-4 py-3 text-left font-medium" />
                </tr>
              </thead>
              <tbody>
                {staff.map((u) => (
                  <tr
                    key={u.id}
                    style={{ borderBottom: `1px solid ${colors.border}` }}
                  >
                    <td className="px-4 py-2.5">
                      <div style={{ color: colors.text }}>{u.name}</div>
                      <div
                        className="text-xs"
                        style={{ color: colors.text, opacity: 0.45 }}
                      >
                        {u.email}
                      </div>
                    </td>
                    <td
                      className="px-4 py-2.5 capitalize"
                      style={{ color: colors.text }}
                    >
                      {u.role}
                    </td>
                    <td
                      className="px-4 py-2.5"
                      style={{ color: colors.text, opacity: 0.6 }}
                    >
                      {u.lastLoginAt
                        ? new Date(u.lastLoginAt).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex justify-end gap-3 text-xs">
                        <button
                          disabled={busy}
                          onClick={() =>
                            act(
                              () =>
                                landlordApi.post(
                                  `/users/${u.id}/force-password-reset`,
                                ),
                              "Password reset code sent",
                            )
                          }
                          className="flex items-center gap-1"
                          style={{ color: colors.text, opacity: 0.6 }}
                        >
                          <KeyRound size={12} /> Reset
                        </button>
                        <button
                          disabled={busy}
                          onClick={() =>
                            act(
                              () =>
                                landlordApi.post(`/users/${u.id}/force-logout`),
                              "User logged out everywhere",
                            )
                          }
                          className="flex items-center gap-1"
                          style={{ color: colors.text, opacity: 0.6 }}
                        >
                          <LogOut size={12} /> Logout
                        </button>
                        <button
                          disabled={busy}
                          onClick={() =>
                            act(
                              () =>
                                landlordApi.post(
                                  `/users/${u.id}/${u.isLocked ? "unlock" : "lock"}`,
                                ),
                              u.isLocked ? "User unlocked" : "User locked",
                            )
                          }
                          className="flex items-center gap-1"
                          style={{ color: colors.text, opacity: 0.6 }}
                        >
                          {u.isLocked ? (
                            <Unlock size={12} />
                          ) : (
                            <Lock size={12} />
                          )}
                          {u.isLocked ? "Unlock" : "Lock"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <PromptModal
        colors={colors}
        state={prompt}
        busy={busy}
        onCancel={() => setPrompt(null)}
      />

      {overrideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0"
            style={{ backgroundColor: "rgba(0,0,0,0.55)" }}
            onClick={() => !busy && setOverrideOpen(false)}
          />
          <div
            className="relative w-full max-w-sm rounded-2xl p-6"
            style={{
              backgroundColor: colors.bg,
              border: `1px solid ${colors.border}`,
            }}
          >
            <h3
              className="mb-4 text-base font-semibold"
              style={{ color: colors.text }}
            >
              Comp / override plan
            </h3>
            <div className="mb-5 flex flex-col gap-3">
              <input
                autoFocus
                value={overridePlanCode}
                onChange={(e) => setOverridePlanCode(e.target.value)}
                placeholder="Plan code, e.g. growth"
                className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: colors.shadeBgSecond,
                  color: colors.text,
                }}
              />
              <input
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Reason (required, audited)"
                className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: colors.shadeBgSecond,
                  color: colors.text,
                }}
              />
            </div>
            <div className="flex justify-end gap-2">
              <GhostButton
                colors={colors}
                disabled={busy}
                onClick={() => setOverrideOpen(false)}
              >
                Cancel
              </GhostButton>
              <PrimaryButton
                colors={colors}
                disabled={
                  busy || !overridePlanCode.trim() || !overrideReason.trim()
                }
                onClick={() => {
                  setOverrideOpen(false);
                  act(
                    () =>
                      landlordApi.post(`/tenants/${companyId}/plan-override`, {
                        planCode: overridePlanCode.trim(),
                        reason: overrideReason.trim(),
                      }),
                    "Plan overridden",
                  );
                }}
              >
                {busy ? "Working…" : "Apply"}
              </PrimaryButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TenantDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[200px] items-center justify-center text-sm opacity-50">
          Loading…
        </div>
      }
    >
      <TenantDetailContent />
    </Suspense>
  );
}
