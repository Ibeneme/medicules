"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import Link from "next/link";
import { Search, ArrowUpRight } from "lucide-react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useTheme } from "@/contexts/theme-context";

type TenantRow = {
  id: string;
  name: string;
  email?: string;
  facilityType: string;
  createdAt: string;
  isSuspended: boolean;
  branchCount: number;
  staffCount: number;
  patientCount: number;
  lifecycleStatus: string;
  subscription: {
    planCode: string;
    status: string;
    expiresAt: string;
    graceEndsAt: string;
    readOnlyEndsAt: string;
  } | null;
};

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
      className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium capitalize"
      style={{ backgroundColor: tone.bg, color: tone.text }}
    >
      {status.replace("_", " ")}
    </span>
  );
}

function LandlordTenantsContent() {
  const { colors } = useTheme();
  const [rows, setRows] = useState<TenantRow[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    landlordApi
      .get("/tenants", {
        params: {
          search: search || undefined,
          status: status || undefined,
          limit: 50,
        },
      })
      .then((res) => setRows(res.data.data.rows))
      .finally(() => setLoading(false));
  }, [search, status]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="min-h-screen p-4 md:p-6"
      style={{ backgroundColor: colors.shadeBgSecond }}
    >
      <div className="mx-auto max-w-[1400px] space-y-6">
        <div>
          <h1
            className="text-3xl font-bold tracking-tight"
            style={{ color: colors.text }}
          >
            Tenants
          </h1>
          <p className="text-sm" style={{ color: colors.text, opacity: 0.5 }}>
            Every company on the platform, their plan and lifecycle status.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <div
            className="flex flex-1 items-center gap-2 rounded-2xl px-4 py-2.5"
            style={{
              backgroundColor: colors.bg,
              border: `1px solid ${colors.border}`,
            }}
          >
            <Search size={14} style={{ color: colors.text, opacity: 0.4 }} />
            <input
              placeholder="Search by name, email or slug…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && load()}
              className="w-full bg-transparent text-sm outline-none"
              style={{ color: colors.text }}
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-2xl px-4 py-2.5 text-sm outline-none"
            style={{
              backgroundColor: colors.bg,
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          >
            <option value="">All statuses</option>
            <option value="trialing">Trialing</option>
            <option value="active">Active</option>
            <option value="grace_period">Grace period</option>
            <option value="read_only">Read-only</option>
            <option value="purged">Purged</option>
            <option value="suspended">Suspended</option>
          </select>
          <button
            onClick={load}
            className="rounded-2xl px-5 py-2.5 text-sm font-medium"
            style={{
              backgroundColor: colors.primary,
              color: colors.invertedText,
            }}
          >
            Apply
          </button>
        </div>

        {loading ? (
          <div className="text-sm" style={{ color: colors.text, opacity: 0.5 }}>
            Loading…
          </div>
        ) : (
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
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-left font-medium">Branches</th>
                  <th className="px-4 py-3 text-left font-medium">Staff</th>
                  <th className="px-4 py-3 text-left font-medium">Patients</th>
                  <th className="px-4 py-3 text-left font-medium">Plan</th>
                  <th className="px-4 py-3 text-right font-medium" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    style={{ borderBottom: `1px solid ${colors.border}` }}
                  >
                    <td className="px-4 py-3">
                      <div
                        className="font-medium"
                        style={{ color: colors.text }}
                      >
                        {r.name}
                      </div>
                      <div
                        className="text-xs"
                        style={{ color: colors.text, opacity: 0.45 }}
                      >
                        {r.email}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={r.lifecycleStatus} />
                    </td>
                    <td className="px-4 py-3" style={{ color: colors.text }}>
                      {r.branchCount}
                    </td>
                    <td className="px-4 py-3" style={{ color: colors.text }}>
                      {r.staffCount}
                    </td>
                    <td className="px-4 py-3" style={{ color: colors.text }}>
                      {r.patientCount}
                    </td>
                    <td
                      className="px-4 py-3"
                      style={{ color: colors.text, opacity: 0.7 }}
                    >
                      {r.subscription?.planCode || "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/landlord/tenants/${r.id}`}
                        className="inline-flex items-center gap-1 text-sm font-semibold"
                        style={{ color: colors.primary }}
                      >
                        View
                        <ArrowUpRight size={13} />
                      </Link>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center"
                      style={{ color: colors.text, opacity: 0.45 }}
                    >
                      No tenants found.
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

export default function LandlordTenantsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[200px] items-center justify-center text-sm opacity-50">
          Loading…
        </div>
      }
    >
      <LandlordTenantsContent />
    </Suspense>
  );
}
