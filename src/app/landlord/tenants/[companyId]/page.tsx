"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { ShieldAlert, ShieldCheck, Eye, KeyRound, LogOut, Lock, Unlock, Download, Gift } from "lucide-react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import {
  useLandlordUI,
  Card,
  Th,
  Pill,
  GhostButton,
  DangerButton,
  PrimaryButton,
  Input,
  Modal,
  PromptModal,
  type PromptState,
} from "@/components/landlord/LandlordUI";

type Detail = {
  company: { _id: string; name: string; email?: string; facilityType: string; isSuspended: boolean; suspendedReason?: string };
  branches: { id: string; name: string; code: string; isActive: boolean; staffCount: number }[];
  subscription: { planCode: string; status: string; trialDays: number; warningDays: number } | null;
  lifecycleStatus: string;
  totals: { staff: number; patients: number };
  staff: { id: string; name: string; email: string; role: string; lastLoginAt?: string; isLocked: boolean }[];
};

export default function TenantDetailPage() {
  const ui = useLandlordUI();
  const { companyId } = useParams<{ companyId: string }>();
  const [data, setData] = useState<Detail | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  // Tracks the currently-open "View As Tenant" session (if any) so it can actually be ended —
  // the backend now supports force-revoking a specific impersonation token by its jti (see
  // auth.middleware.ts + impersonation-denylist.util.ts) rather than that action being audit-only.
  const [activeImpersonation, setActiveImpersonation] = useState<{ jti?: string; email: string } | null>(null);

  // Themed replacements for window.prompt(...) — single-field dialogs driven by this state.
  const [prompt, setPrompt] = useState<PromptState>(null);
  // The comp/override-plan action needs two fields (plan code + reason), so it gets its own
  // small modal instead of the generic single-field PromptModal.
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overridePlanCode, setOverridePlanCode] = useState("");
  const [overrideReason, setOverrideReason] = useState("");

  const load = useCallback(() => {
    landlordApi.get(`/tenants/${companyId}`).then((res) => setData(res.data.data));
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
      <div className="text-sm" style={{ color: ui.muted }}>
        Loading…
      </div>
    );
  const { company, branches, subscription, lifecycleStatus, totals, staff } = data;
  const canImpersonate = lifecycleStatus === "locked" || lifecycleStatus === "suspended";

  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold" style={{ color: ui.text }}>
            {company.name}
          </h1>
          <div className="text-sm" style={{ color: ui.muted }}>
            {company.email} · {company.facilityType}
          </div>
        </div>
        <Pill ui={ui} tone={lifecycleStatus}>
          {lifecycleStatus.replace("_", " ")}
        </Pill>
      </div>

      {msg && (
        <div className="mb-4 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: ui.border, backgroundColor: ui.inner, color: ui.text }}>
          {msg}
        </div>
      )}

      <div className="mb-8 grid grid-cols-3 gap-4">
        <Card ui={ui} className="!p-4">
          <div className="text-xs" style={{ color: ui.muted }}>
            Branches
          </div>
          <div className="text-xl font-semibold">{branches.length}</div>
        </Card>
        <Card ui={ui} className="!p-4">
          <div className="text-xs" style={{ color: ui.muted }}>
            Staff
          </div>
          <div className="text-xl font-semibold">{totals.staff}</div>
        </Card>
        <Card ui={ui} className="!p-4">
          <div className="text-xs" style={{ color: ui.muted }}>
            Patients
          </div>
          <div className="text-xl font-semibold">{totals.patients}</div>
        </Card>
      </div>

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide" style={{ color: ui.muted }}>
          Actions
        </h2>
        <div className="flex flex-wrap gap-2">
          {company.isSuspended ? (
            <GhostButton ui={ui} disabled={busy} onClick={() => act(() => landlordApi.post(`/tenants/${companyId}/unsuspend`), "Tenant unsuspended")}>
              <span className="flex items-center gap-2">
                <ShieldCheck size={14} /> Unsuspend
              </span>
            </GhostButton>
          ) : (
            <DangerButton
              ui={ui}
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
                    act(() => landlordApi.post(`/tenants/${companyId}/suspend`, { reason }), "Tenant suspended");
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
            ui={ui}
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
                  act(() => landlordApi.patch(`/tenants/${companyId}/trial-warning-days`, { trialDays: Number(days) }), "Trial days updated");
                },
              })
            }
          >
            Adjust trial days
          </GhostButton>

          <GhostButton
            ui={ui}
            disabled={busy}
            onClick={() =>
              setPrompt({
                title: "Adjust warning days",
                message: "Set warning/grace days to:",
                placeholder: "e.g. 14",
                initialValue: String(subscription?.warningDays ?? 14),
                confirmLabel: "Save",
                onSubmit: (days) => {
                  setPrompt(null);
                  if (!days) return;
                  act(() => landlordApi.patch(`/tenants/${companyId}/trial-warning-days`, { warningDays: Number(days) }), "Warning days updated");
                },
              })
            }
          >
            Adjust warning days
          </GhostButton>

          <GhostButton
            ui={ui}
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
            ui={ui}
            disabled={busy || !canImpersonate || !!activeImpersonation}
            onClick={() =>
              setPrompt({
                title: "View as tenant",
                message: "Reason for viewing as this tenant (required, audited):",
                placeholder: "e.g. Investigating support ticket #1234",
                confirmLabel: "Start session",
                onSubmit: async (reason) => {
                  setPrompt(null);
                  if (!reason) return;
                  setBusy(true);
                  setMsg(null);
                  try {
                    const res = await landlordApi.post(`/tenants/${companyId}/impersonate`, { reason });
                    const viewingAs = res.data.data.viewingAs;
                    setActiveImpersonation({ jti: res.data.data.jti, email: viewingAs.email });
                    setMsg(`View-as token issued for ${viewingAs.email}. Expires in 30 minutes.`);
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
              ui={ui}
              disabled={busy}
              onClick={() =>
                act(async () => {
                  await landlordApi.post(`/tenants/${companyId}/impersonate/end`, { jti: activeImpersonation.jti });
                  setActiveImpersonation(null);
                }, "Impersonation session ended")
              }
            >
              <span className="flex items-center gap-2">
                <LogOut size={14} /> End session ({activeImpersonation.email})
              </span>
            </DangerButton>
          )}

          <GhostButton ui={ui} disabled={busy} onClick={() => act(() => landlordApi.get(`/tenants/${companyId}/export`), "Export generated (check downloads/response)")}>
            <span className="flex items-center gap-2">
              <Download size={14} /> Export tenant data
            </span>
          </GhostButton>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide" style={{ color: ui.muted }}>
          Branches
        </h2>
        <Card ui={ui} className="!p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b" style={{ borderColor: ui.border }}>
                <Th ui={ui}>Name</Th>
                <Th ui={ui}>Code</Th>
                <Th ui={ui}>Staff</Th>
                <Th ui={ui}>Status</Th>
                <Th ui={ui} />
              </tr>
            </thead>
            <tbody>
              {branches.map((b) => (
                <tr key={b.id} className="border-b last:border-0" style={{ borderColor: ui.border }}>
                  <td className="px-3 py-2.5">{b.name}</td>
                  <td className="px-3 py-2.5">{b.code}</td>
                  <td className="px-3 py-2.5">{b.staffCount}</td>
                  <td className="px-3 py-2.5">{b.isActive ? "Active" : "Disabled"}</td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      disabled={busy}
                      onClick={() => act(() => landlordApi.patch(`/tenants/${companyId}/branches/${b.id}`, { isActive: !b.isActive }), "Branch updated")}
                      className="text-xs font-semibold underline"
                      style={{ color: ui.primary }}
                    >
                      {b.isActive ? "Disable" : "Enable"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide" style={{ color: ui.muted }}>
          Staff accounts
        </h2>
        <Card ui={ui} className="!p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b" style={{ borderColor: ui.border }}>
                <Th ui={ui}>Name</Th>
                <Th ui={ui}>Role</Th>
                <Th ui={ui}>Last login</Th>
                <Th ui={ui} />
              </tr>
            </thead>
            <tbody>
              {staff.map((u) => (
                <tr key={u.id} className="border-b last:border-0" style={{ borderColor: ui.border }}>
                  <td className="px-3 py-2.5">
                    <div>{u.name}</div>
                    <div className="text-xs" style={{ color: ui.muted }}>
                      {u.email}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 capitalize">{u.role}</td>
                  <td className="px-3 py-2.5">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString() : "—"}</td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="flex justify-end gap-3 text-xs">
                      <button
                        disabled={busy}
                        onClick={() => act(() => landlordApi.post(`/users/${u.id}/force-password-reset`), "Password reset code sent")}
                        className="flex items-center gap-1 transition-colors"
                        style={{ color: ui.muted }}
                      >
                        <KeyRound size={12} /> Reset
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => act(() => landlordApi.post(`/users/${u.id}/force-logout`), "User logged out everywhere")}
                        className="flex items-center gap-1 transition-colors"
                        style={{ color: ui.muted }}
                      >
                        <LogOut size={12} /> Logout
                      </button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          act(
                            () => landlordApi.post(`/users/${u.id}/${u.isLocked ? "unlock" : "lock"}`),
                            u.isLocked ? "User unlocked" : "User locked",
                          )
                        }
                        className="flex items-center gap-1 transition-colors"
                        style={{ color: ui.muted }}
                      >
                        {u.isLocked ? <Unlock size={12} /> : <Lock size={12} />}
                        {u.isLocked ? "Unlock" : "Lock"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <PromptModal ui={ui} state={prompt} busy={busy} onCancel={() => setPrompt(null)} />

      <Modal ui={ui} open={overrideOpen} title="Comp / override plan" onClose={() => !busy && setOverrideOpen(false)} maxWidth="max-w-sm">
        <div className="mb-5 flex flex-col gap-3">
          <Input ui={ui} autoFocus value={overridePlanCode} onChange={(e) => setOverridePlanCode(e.target.value)} placeholder="Plan code, e.g. growth" />
          <Input ui={ui} value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="Reason (required, audited)" />
        </div>
        <div className="flex justify-end gap-2">
          <GhostButton ui={ui} disabled={busy} onClick={() => setOverrideOpen(false)}>
            Cancel
          </GhostButton>
          <PrimaryButton
            ui={ui}
            disabled={busy || !overridePlanCode.trim() || !overrideReason.trim()}
            onClick={() => {
              setOverrideOpen(false);
              act(
                () => landlordApi.post(`/tenants/${companyId}/plan-override`, { planCode: overridePlanCode.trim(), reason: overrideReason.trim() }),
                "Plan overridden",
              );
            }}
          >
            {busy ? "Working…" : "Apply"}
          </PrimaryButton>
        </div>
      </Modal>
    </div>
  );
}
