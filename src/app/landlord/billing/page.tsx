"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { KeyRound, Tags, CheckCircle2, XCircle, Copy } from "lucide-react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useTheme } from "@/contexts/theme-context";

type GatewayConfig = {
  configured: boolean;
  mode: "test" | "live" | null;
  publicKeyConfigured: boolean;
  webhookUrl: string;
  lastWebhookAt: string | null;
  lastWebhookStatus: "ok" | "failed" | null;
} | null;
type Payment = {
  _id: string;
  companyId: { name: string } | string;
  amount: number;
  currency: string;
  status: string;
  createdAt: string;
};

const STATUS_BADGE: Record<string, { bg: string; text: string }> = {
  success: { bg: "rgba(34,197,94,0.14)", text: "#16a34a" },
  pending: { bg: "rgba(245,158,11,0.16)", text: "#d97706" },
  failed: { bg: "rgba(239,68,68,0.16)", text: "#dc2626" },
};

function StatusPill({ status }: { status: string }) {
  const tone = STATUS_BADGE[status] ?? {
    bg: "rgba(107,114,128,0.16)",
    text: "#4b5563",
  };
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium capitalize"
      style={{ backgroundColor: tone.bg, color: tone.text }}
    >
      {status}
    </span>
  );
}

export default function BillingPage() {
  const { colors } = useTheme();
  const [tab, setTab] = useState<"gateway" | "payments">("gateway");
  const [gateway, setGateway] = useState<GatewayConfig>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    landlordApi.get("/gateway-config").then((res) => setGateway(res.data.data));
    landlordApi.get("/payments").then((res) => setPayments(res.data.data.rows));
  }, []);

  function copyWebhookUrl() {
    if (!gateway?.webhookUrl) return;
    navigator.clipboard?.writeText(gateway.webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div
      className="min-h-screen p-4 md:p-6"
      style={{ backgroundColor: colors.shadeBgSecond }}
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: colors.text }}>
              Billing
            </h1>
            <p className="text-sm" style={{ color: colors.text, opacity: 0.5 }}>
              Platform Paystack gateway and tenant SaaS payments. Plan pricing
              itself lives on its own page.
            </p>
          </div>
          <Link href="/landlord/pricing">
            <button
              className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium"
              style={{
                backgroundColor: colors.bg,
                border: `1px solid ${colors.border}`,
                color: colors.text,
              }}
            >
              <Tags size={14} /> Manage pricing plans
            </button>
          </Link>
        </div>

        <div
          className="flex gap-1 rounded-full p-1 w-fit"
          style={{ backgroundColor: colors.shadeBgSecond }}
        >
          {(["gateway", "payments"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="rounded-full px-4 py-2 text-sm font-medium capitalize transition"
              style={
                tab === t
                  ? { backgroundColor: colors.bg, color: colors.text }
                  : { color: colors.text, opacity: 0.5 }
              }
            >
              {t === "gateway" ? "Paystack config" : t}
            </button>
          ))}
        </div>

        {tab === "gateway" && (
          <div
            className="max-w-md rounded-2xl p-6"
            style={{
              backgroundColor: colors.bg,
              border: `1px solid ${colors.border}`,
            }}
          >
            <div className="flex flex-col gap-4">
              <p className="text-xs" style={{ color: colors.text, opacity: 0.55 }}>
                The platform&apos;s Paystack keys are read directly from the server
                environment (<code>PAYSTACK_SECRET_KEY</code> /{" "}
                <code>PAYSTACK_PUBLIC_KEY</code>) — there&apos;s no key input here by
                design, so a secret can never leak through this screen.
              </p>

              <div className="flex items-center justify-between rounded-xl px-3.5 py-3" style={{ backgroundColor: colors.shadeBgSecond }}>
                <div className="flex items-center gap-2 text-sm" style={{ color: colors.text }}>
                  {gateway?.configured ? (
                    <CheckCircle2 size={15} style={{ color: "#16a34a" }} />
                  ) : (
                    <XCircle size={15} style={{ color: "#dc2626" }} />
                  )}
                  <span>
                    Secret key:{" "}
                    <strong>{gateway?.configured ? `configured (${gateway.mode})` : "not set"}</strong>
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl px-3.5 py-3" style={{ backgroundColor: colors.shadeBgSecond }}>
                <div className="flex items-center gap-2 text-sm" style={{ color: colors.text }}>
                  {gateway?.publicKeyConfigured ? (
                    <CheckCircle2 size={15} style={{ color: "#16a34a" }} />
                  ) : (
                    <XCircle size={15} style={{ color: "#dc2626" }} />
                  )}
                  <span>
                    Public key:{" "}
                    <strong>{gateway?.publicKeyConfigured ? "configured" : "not set"}</strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="flex items-center gap-1.5 text-xs" style={{ color: colors.text, opacity: 0.6 }}>
                  <KeyRound size={12} /> Webhook URL (paste into Paystack dashboard)
                </span>
                <div className="flex items-center gap-2 rounded-xl px-3.5 py-2.5" style={{ backgroundColor: colors.shadeBgSecond }}>
                  <code className="flex-1 truncate text-xs" style={{ color: colors.text }}>
                    {gateway?.webhookUrl || "—"}
                  </code>
                  <button type="button" onClick={copyWebhookUrl} className="shrink-0" aria-label="Copy webhook URL">
                    <Copy size={13} style={{ color: colors.primary }} />
                  </button>
                </div>
                {copied && (
                  <span className="text-xs" style={{ color: "#16a34a" }}>
                    Copied
                  </span>
                )}
              </div>

              <div className="text-xs" style={{ color: colors.text, opacity: 0.55 }}>
                Last webhook:{" "}
                {gateway?.lastWebhookAt
                  ? `${new Date(gateway.lastWebhookAt).toLocaleString()} (${gateway.lastWebhookStatus})`
                  : "none received yet"}
              </div>
            </div>
          </div>
        )}

        {tab === "payments" && (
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
                  <th className="px-4 py-3 text-left font-medium">Tenant</th>
                  <th className="px-4 py-3 text-left font-medium">Amount</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-left font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr
                    key={p._id}
                    style={{ borderBottom: `1px solid ${colors.border}` }}
                  >
                    <td className="px-4 py-2.5" style={{ color: colors.text }}>
                      {typeof p.companyId === "string"
                        ? p.companyId
                        : p.companyId.name}
                    </td>
                    <td className="px-4 py-2.5" style={{ color: colors.text }}>
                      {p.currency} {p.amount.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusPill status={p.status} />
                    </td>
                    <td
                      className="px-4 py-2.5"
                      style={{ color: colors.text, opacity: 0.6 }}
                    >
                      {new Date(p.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-10 text-center text-sm"
                      style={{ color: colors.text, opacity: 0.45 }}
                    >
                      No payments recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
