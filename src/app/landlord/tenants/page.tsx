"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useLandlordUI, Card, PageHeader, Th, Pill, GhostButton } from "@/components/landlord/LandlordUI";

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
  subscription: { planCode: string; status: string; trialEndsAt: string; warningEndsAt: string } | null;
};

export default function LandlordTenantsPage() {
  const ui = useLandlordUI();
  const [rows, setRows] = useState<TenantRow[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    landlordApi
      .get("/tenants", { params: { search: search || undefined, status: status || undefined, limit: 50 } })
      .then((res) => setRows(res.data.data.rows))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <PageHeader ui={ui} title="Tenants" />

      <div className="mb-4 flex gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-xl border px-3 py-2" style={{ borderColor: ui.border, backgroundColor: ui.inner }}>
          <Search size={14} style={{ color: ui.muted }} />
          <input
            placeholder="Search by name, email or slug…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: ui.text }}
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border px-3 py-2 text-sm"
          style={{ borderColor: ui.border, backgroundColor: ui.inner, color: ui.text }}
        >
          <option value="">All statuses</option>
          <option value="trialing">Trialing</option>
          <option value="active">Active</option>
          <option value="read_only">Read-only (grace)</option>
          <option value="locked">Locked</option>
          <option value="suspended">Suspended</option>
        </select>
        <GhostButton ui={ui} onClick={load}>
          Apply
        </GhostButton>
      </div>

      {loading ? (
        <div className="text-sm" style={{ color: ui.muted }}>
          Loading…
        </div>
      ) : (
        <Card ui={ui} className="!p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b" style={{ borderColor: ui.border }}>
                <Th ui={ui}>Name</Th>
                <Th ui={ui}>Status</Th>
                <Th ui={ui}>Branches</Th>
                <Th ui={ui}>Staff</Th>
                <Th ui={ui}>Patients</Th>
                <Th ui={ui}>Plan</Th>
                <Th ui={ui} className="text-right" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b last:border-0" style={{ borderColor: ui.border }}>
                  <td className="px-3 py-3">
                    <div className="font-medium">{r.name}</div>
                    <div className="text-xs" style={{ color: ui.muted }}>
                      {r.email}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <Pill ui={ui} tone={r.lifecycleStatus}>
                      {r.lifecycleStatus.replace("_", " ")}
                    </Pill>
                  </td>
                  <td className="px-3 py-3">{r.branchCount}</td>
                  <td className="px-3 py-3">{r.staffCount}</td>
                  <td className="px-3 py-3">{r.patientCount}</td>
                  <td className="px-3 py-3">{r.subscription?.planCode || "—"}</td>
                  <td className="px-3 py-3 text-right">
                    <Link href={`/landlord/tenants/${r.id}`} className="text-sm font-semibold underline" style={{ color: ui.primary }}>
                      View
                    </Link>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center" style={{ color: ui.muted }}>
                    No tenants found.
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
