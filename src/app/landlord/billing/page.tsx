"use client";

import { useEffect, useState } from "react";
import { Plus, KeyRound } from "lucide-react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useLandlordUI, Card, PageHeader, Input, PrimaryButton, Th, Pill } from "@/components/landlord/LandlordUI";

type Plan = { _id: string; code: string; name: string; price: number; currency: string; billingCycle: string; isActive: boolean };
type GatewayConfig = {
  activeMode: "test" | "live";
  test: { publicKey?: string; hasSecret: boolean; secretLast4?: string };
  live: { publicKey?: string; hasSecret: boolean; secretLast4?: string };
} | null;
type Payment = { _id: string; companyId: { name: string } | string; amount: number; currency: string; status: string; createdAt: string };

export default function BillingPage() {
  const ui = useLandlordUI();
  const [tab, setTab] = useState<"plans" | "gateway" | "payments">("plans");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [gateway, setGateway] = useState<GatewayConfig>(null);
  const [payments, setPayments] = useState<Payment[]>([]);

  const [planCode, setPlanCode] = useState("");
  const [planName, setPlanName] = useState("");
  const [planPrice, setPlanPrice] = useState("");

  const [gwMode, setGwMode] = useState<"test" | "live">("test");
  const [gwPublicKey, setGwPublicKey] = useState("");
  const [gwSecret, setGwSecret] = useState("");

  useEffect(() => {
    landlordApi.get("/pricing-plans").then((res) => setPlans(res.data.data));
    landlordApi.get("/gateway-config").then((res) => setGateway(res.data.data));
    landlordApi.get("/payments").then((res) => setPayments(res.data.data.rows));
  }, []);

  async function createPlan(e: React.FormEvent) {
    e.preventDefault();
    if (!planCode || !planName || !planPrice) return;
    const res = await landlordApi.post("/pricing-plans", { code: planCode, name: planName, price: Number(planPrice), currency: "NGN", billingCycle: "monthly" });
    setPlans((p) => [...p, res.data.data]);
    setPlanCode("");
    setPlanName("");
    setPlanPrice("");
  }

  async function saveGateway(e: React.FormEvent) {
    e.preventDefault();
    const res = await landlordApi.patch("/gateway-config", {
      mode: gwMode,
      publicKey: gwPublicKey || undefined,
      secret: gwSecret || undefined,
    });
    setGateway(res.data.data);
    setGwSecret("");
  }

  return (
    <div className="max-w-4xl">
      <PageHeader ui={ui} title="Billing" />

      <div className="mb-6 flex gap-2 border-b" style={{ borderColor: ui.border }}>
        {(["plans", "gateway", "payments"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="border-b-2 px-3 py-2 text-sm capitalize transition-colors"
            style={{
              borderColor: tab === t ? ui.primary : "transparent",
              color: tab === t ? ui.text : ui.muted,
            }}
          >
            {t === "gateway" ? "Paystack config" : t}
          </button>
        ))}
      </div>

      {tab === "plans" && (
        <div>
          <Card ui={ui} className="mb-6">
            <form onSubmit={createPlan} className="flex gap-3">
              <Input ui={ui} placeholder="code (e.g. growth)" value={planCode} onChange={(e) => setPlanCode(e.target.value)} className="flex-1" />
              <Input ui={ui} placeholder="Name" value={planName} onChange={(e) => setPlanName(e.target.value)} className="flex-1" />
              <Input ui={ui} placeholder="Price (NGN)" value={planPrice} onChange={(e) => setPlanPrice(e.target.value)} className="w-32" />
              <PrimaryButton ui={ui} type="submit">
                <span className="flex items-center gap-2">
                  <Plus size={14} /> Add plan
                </span>
              </PrimaryButton>
            </form>
          </Card>
          <Card ui={ui} className="!p-0 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b" style={{ borderColor: ui.border }}>
                  <Th ui={ui}>Name</Th>
                  <Th ui={ui}>Code</Th>
                  <Th ui={ui}>Price</Th>
                  <Th ui={ui}>Cycle</Th>
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p._id} className="border-b" style={{ borderColor: ui.border }}>
                    <td className="px-3 py-2">{p.name}</td>
                    <td className="px-3 py-2">{p.code}</td>
                    <td className="px-3 py-2">
                      {p.currency} {p.price.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 capitalize">{p.billingCycle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === "gateway" && (
        <Card ui={ui} className="max-w-md">
          <form onSubmit={saveGateway} className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-sm" style={{ color: ui.muted }}>
              <KeyRound size={14} />
              Active mode: <strong style={{ color: ui.text }}>{gateway?.activeMode || "—"}</strong>
            </div>
            <select
              value={gwMode}
              onChange={(e) => setGwMode(e.target.value as any)}
              className="rounded-xl border px-3 py-2 text-sm outline-none"
              style={{ backgroundColor: ui.inner, borderColor: ui.border, color: ui.text }}
            >
              <option value="test">Test keys</option>
              <option value="live">Live keys</option>
            </select>
            <Input ui={ui} placeholder="Public key (pk_...)" value={gwPublicKey} onChange={(e) => setGwPublicKey(e.target.value)} />
            <Input
              ui={ui}
              placeholder={gateway?.[gwMode]?.hasSecret ? `Secret key (•••• ${gateway[gwMode]?.secretLast4})` : "Secret key (sk_...)"}
              value={gwSecret}
              onChange={(e) => setGwSecret(e.target.value)}
              type="password"
            />
            <div className="w-fit">
              <PrimaryButton ui={ui} type="submit">
                Save
              </PrimaryButton>
            </div>
          </form>
        </Card>
      )}

      {tab === "payments" && (
        <Card ui={ui} className="!p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b" style={{ borderColor: ui.border }}>
                <Th ui={ui}>Tenant</Th>
                <Th ui={ui}>Amount</Th>
                <Th ui={ui}>Status</Th>
                <Th ui={ui}>Date</Th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p._id} className="border-b" style={{ borderColor: ui.border }}>
                  <td className="px-3 py-2">{typeof p.companyId === "string" ? p.companyId : p.companyId.name}</td>
                  <td className="px-3 py-2">
                    {p.currency} {p.amount.toLocaleString()}
                  </td>
                  <td className="px-3 py-2">
                    <Pill ui={ui} tone={p.status}>
                      {p.status}
                    </Pill>
                  </td>
                  <td className="px-3 py-2">{new Date(p.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-center text-sm" style={{ color: ui.muted }}>
                    No payments recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
