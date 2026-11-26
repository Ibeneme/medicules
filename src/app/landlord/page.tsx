"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Users,
  HeartPulse,
  Layers,
  Wallet,
  Bell,
  Settings,
  Search,
  ChevronDown,
  Upload,
  SlidersHorizontal,
  MoreHorizontal,
  ShoppingCart,
} from "lucide-react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useTheme } from "@/contexts/theme-context";

type Overview = {
  totalTenants: number;
  totalBranches: number;
  totalStaff: number;
  totalPatients: number;
  tenantsByStatus: Record<string, number>;
  revenue: { total: number; thisMonth: number };
};

type Colors = ReturnType<typeof useTheme>["colors"];

// Placeholder monthly series — replace with a real /overview/trends endpoint.
// Kept deterministic (no Math.random) so server/client render match.
const MONTHLY_TREND = [
  { label: "May", sales: 180, revenue: 1.8 },
  { label: "Jun", sales: 140, revenue: 1.4 },
  { label: "Jul", sales: 120, revenue: 1.2 },
  { label: "Aug", sales: 440, revenue: 4.5 },
  { label: "Sep", sales: 260, revenue: 2.6 },
  { label: "Oct", sales: 200, revenue: 2.0 },
  { label: "Nov", sales: 310, revenue: 3.1 },
  { label: "Dec", sales: 230, revenue: 2.3 },
];

function HeroStat({
  colors,
  label,
  value,
  sub,
  icon: Icon,
}: {
  colors: Colors;
  label: string;
  value: string | number;
  sub?: string;
  icon: any;
}) {
  return (
    <div
      className="rounded-2xl p-5"
      style={{ backgroundColor: colors.primary, color: colors.invertedText }}
    >
      <div className="mb-6 flex items-center justify-between">
        <span className="text-sm font-medium opacity-90">{label}</span>
        <div
          className="flex h-8 w-8 items-center justify-center rounded-full"
          style={{ backgroundColor: "rgba(255,255,255,0.18)" }}
        >
          <Icon size={15} />
        </div>
      </div>
      <div className="mb-2 text-3xl font-bold">{value}</div>
      {sub && <div className="text-xs opacity-80">{sub}</div>}
    </div>
  );
}

function Stat({
  colors,
  label,
  value,
  sub,
  icon: Icon,
}: {
  colors: Colors;
  label: string;
  value: string | number;
  sub?: string;
  icon: any;
}) {
  return (
    <div
      className="rounded-2xl p-5"
      style={{
        backgroundColor: colors.shadeBg,
        border: `1px solid ${colors.border}`,
      }}
    >
      <div className="mb-6 flex items-center justify-between">
        <span
          className="text-sm font-medium"
          style={{ color: colors.text, opacity: 0.7 }}
        >
          {label}
        </span>
        <div
          className="flex h-8 w-8 items-center justify-center rounded-full"
          style={{
            backgroundColor: colors.shadeBgSecond,
            color: colors.primary,
          }}
        >
          <Icon size={15} />
        </div>
      </div>
      <div className="mb-2 text-3xl font-bold" style={{ color: colors.text }}>
        {value}
      </div>
      {sub && (
        <div className="text-xs" style={{ color: colors.text, opacity: 0.45 }}>
          {sub}
        </div>
      )}
    </div>
  );
}

function BarChart({ colors }: { colors: Colors }) {
  const [hovered, setHovered] = useState<number | null>(3);
  const max = Math.max(...MONTHLY_TREND.map((m) => m.sales));
  const active = hovered ?? 3;

  return (
    <div className="relative">
      <div className="flex h-64 items-end gap-4 px-2">
        {MONTHLY_TREND.map((m, i) => {
          const heightPct = (m.sales / max) * 100;
          const isActive = i === active;
          return (
            <div
              key={m.label}
              className="flex flex-1 flex-col items-center gap-2"
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
            >
              <div className="relative flex h-full w-full items-end justify-center">
                {isActive && (
                  <div
                    className="absolute -top-2 left-1/2 w-44 -translate-x-1/2 -translate-y-full rounded-xl p-3 text-xs shadow-lg"
                    style={{
                      backgroundColor: colors.bg,
                      border: `1px solid ${colors.border}`,
                      color: colors.text,
                    }}
                  >
                    <div className="mb-1.5 font-semibold">{m.label} 2026</div>
                    <div className="flex items-center justify-between gap-6 opacity-70">
                      <span>Total Sales</span>
                      <span className="font-medium" style={{ opacity: 1 }}>
                        {m.sales}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-6 opacity-70">
                      <span>Total Revenue</span>
                      <span className="font-medium" style={{ opacity: 1 }}>
                        ${m.revenue}k
                      </span>
                    </div>
                  </div>
                )}
                <div
                  className="w-full max-w-10 cursor-pointer rounded-xl transition-all"
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor: isActive
                      ? colors.primary
                      : colors.shadeBgSecond,
                    opacity: isActive ? 1 : 0.7,
                  }}
                />
              </div>
              <span
                className="text-xs"
                style={{ color: colors.text, opacity: 0.45 }}
              >
                {m.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SalesGauge({
  colors,
  percent,
  salesCount,
  revenueLabel,
}: {
  colors: Colors;
  percent: number;
  salesCount: number;
  revenueLabel: string;
}) {
  const bars = 14;
  return (
    <div className="flex flex-col items-center">
      <div className="relative mb-2 h-28 w-56">
        {Array.from({ length: bars }).map((_, i) => {
          const angle = -90 + (180 / (bars - 1)) * i;
          const filled = i / (bars - 1) <= percent / 100;
          return (
            <div
              key={i}
              className="absolute bottom-0 left-1/2 h-11 w-2.5 origin-bottom rounded-full"
              style={{
                transform: `rotate(${angle}deg) translateX(-50%)`,
                backgroundColor: filled ? colors.primary : colors.shadeBgSecond,
                opacity: filled ? 0.35 + 0.65 * (i / bars) : 1,
              }}
            />
          );
        })}
        <div className="absolute inset-x-0 bottom-0 text-center">
          <div className="text-2xl font-bold" style={{ color: colors.text }}>
            {percent.toFixed(1)}%
          </div>
          <div
            className="text-[11px]"
            style={{ color: colors.text, opacity: 0.5 }}
          >
            Sales Growth
          </div>
        </div>
      </div>

      <div className="mt-4 grid w-full grid-cols-2 gap-3">
        <div
          className="rounded-xl p-3"
          style={{ backgroundColor: colors.shadeBgSecond }}
        >
          <div
            className="text-[11px]"
            style={{ color: colors.text, opacity: 0.5 }}
          >
            Number of Sales
          </div>
          <div className="text-lg font-bold" style={{ color: colors.text }}>
            {salesCount.toLocaleString()}
          </div>
        </div>
        <div
          className="rounded-xl p-3"
          style={{ backgroundColor: colors.shadeBgSecond }}
        >
          <div
            className="text-[11px]"
            style={{ color: colors.text, opacity: 0.5 }}
          >
            Total Revenue
          </div>
          <div className="text-lg font-bold" style={{ color: colors.text }}>
            {revenueLabel}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LandlordOverviewPage() {
  const { colors } = useTheme();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    landlordApi
      .get("/overview")
      .then((res) => setData(res.data.data))
      .catch((err) =>
        setError(err?.response?.data?.message || "Failed to load overview"),
      );
  }, []);

  const activeCount = useMemo(
    () => (data ? (data.tenantsByStatus["active"] ?? 0) : 0),
    [data],
  );

  if (error)
    return (
      <div className="flex min-h-[200px] items-center justify-center text-sm text-rose-500">
        {error}
      </div>
    );
  if (!data)
    return (
      <div
        className="flex min-h-[200px] items-center justify-center text-sm"
        style={{ color: colors.text, opacity: 0.5 }}
      >
        Loading…
      </div>
    );

  const statusEntries = Object.entries(data.tenantsByStatus);
  const growthPercent =
    data.totalTenants > 0 ? (activeCount / data.totalTenants) * 100 : 0;

  return (
    <div
      className="min-h-screen p-4 md:p-6"
      style={{ backgroundColor: colors.shadeBgSecond }}
    >
      <div className="mx-auto max-w-[1400px] space-y-6">
        {/* Page header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1
              className="text-3xl font-bold tracking-tight"
              style={{ color: colors.text }}
            >
              Tenants Overview
            </h1>
            <p className="text-sm" style={{ color: colors.text, opacity: 0.5 }}>
              Your current platform summary and activity
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium"
              style={{
                backgroundColor: colors.bg,
                border: `1px solid ${colors.border}`,
                color: colors.text,
              }}
            >
              This Month
              <ChevronDown size={14} />
            </button>
            <button
              className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium"
              style={{
                backgroundColor: colors.bg,
                border: `1px solid ${colors.border}`,
                color: colors.text,
              }}
            >
              <Upload size={14} />
              Export
            </button>
            <button
              className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium"
              style={{
                backgroundColor: colors.primary,
                color: colors.invertedText,
              }}
            >
              <SlidersHorizontal size={14} />
              Filter
            </button>
          </div>
        </div>

        {/* Stat row */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <HeroStat
            colors={colors}
            label="Total Tenants"
            value={data.totalTenants}
            sub={`${activeCount} active`}
            icon={Building2}
          />
          <Stat
            colors={colors}
            label="Branches"
            value={data.totalBranches}
            sub="Across all tenants"
            icon={Layers}
          />
          <Stat
            colors={colors}
            label="Staff"
            value={data.totalStaff}
            sub="Platform-wide"
            icon={Users}
          />
          <Stat
            colors={colors}
            label="Total Revenue"
            value={`₦${data.revenue.thisMonth.toLocaleString()}`}
            sub={`₦${data.revenue.total.toLocaleString()} all-time`}
            icon={Wallet}
          />
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
          <div
            className="rounded-2xl p-6"
            style={{
              backgroundColor: colors.bg,
              border: `1px solid ${colors.border}`,
            }}
          >
            <div className="mb-6 flex items-center justify-between">
              <h2
                className="text-base font-semibold"
                style={{ color: colors.text }}
              >
                Performance Overview
              </h2>
              <button
                className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: colors.shadeBgSecond,
                  color: colors.text,
                }}
              >
                This Week
                <ChevronDown size={12} />
              </button>
            </div>
            <BarChart colors={colors} />
          </div>

          <div
            className="rounded-2xl p-6"
            style={{
              backgroundColor: colors.bg,
              border: `1px solid ${colors.border}`,
            }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2
                className="text-base font-semibold"
                style={{ color: colors.text }}
              >
                Tenant Health
              </h2>
              <MoreHorizontal
                size={16}
                style={{ color: colors.text, opacity: 0.4 }}
              />
            </div>
            <SalesGauge
              colors={colors}
              percent={growthPercent}
              salesCount={data.totalPatients}
              revenueLabel={`₦${(data.revenue.total / 1000).toFixed(1)}k`}
            />
          </div>
        </div>

        {/* Table */}
        <div
          className="rounded-2xl p-6"
          style={{
            backgroundColor: colors.bg,
            border: `1px solid ${colors.border}`,
          }}
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <h2
              className="text-base font-semibold"
              style={{ color: colors.text }}
            >
              Tenants by Status
            </h2>
            <div
              className="flex items-center gap-2 rounded-full px-4 py-2 text-sm"
              style={{
                backgroundColor: colors.shadeBgSecond,
                color: colors.text,
                opacity: 0.6,
              }}
            >
              <Search size={14} />
              <span>Search status…</span>
            </div>
          </div>

          <table className="w-full text-sm">
            <thead>
              <tr style={{ color: colors.text, opacity: 0.45 }}>
                <th className="pb-3 text-left font-medium">Status</th>
                <th className="pb-3 text-left font-medium">Tenants</th>
                <th className="pb-3 text-left font-medium">Share</th>
              </tr>
            </thead>
            <tbody>
              {statusEntries.map(([status, count]) => {
                const pct =
                  data.totalTenants > 0 ? (count / data.totalTenants) * 100 : 0;
                return (
                  <tr
                    key={status}
                    style={{ borderTop: `1px solid ${colors.border}` }}
                  >
                    <td className="py-3">
                      <span
                        className="flex items-center gap-2 capitalize"
                        style={{ color: colors.text }}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: colors.primary }}
                        />
                        {status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-3" style={{ color: colors.text }}>
                      {count}
                    </td>
                    <td
                      className="py-3"
                      style={{ color: colors.text, opacity: 0.6 }}
                    >
                      {pct.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
