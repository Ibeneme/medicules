"use client";

import { useEffect, useState } from "react";
import { Building2, Users, HeartPulse, Layers, Wallet } from "lucide-react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useLandlordUI, Card, PageHeader, Pill, type LandlordUI } from "@/components/landlord/LandlordUI";

type Overview = {
  totalTenants: number;
  totalBranches: number;
  totalStaff: number;
  totalPatients: number;
  tenantsByStatus: Record<string, number>;
  revenue: { total: number; thisMonth: number };
};

function Stat({ ui, label, value, icon: Icon }: { ui: LandlordUI; label: string; value: string | number; icon: any }) {
  return (
    <Card ui={ui}>
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide" style={{ color: ui.muted }}>
          {label}
        </span>
        <Icon size={16} style={{ color: ui.muted }} />
      </div>
      <div className="text-2xl font-semibold">{value}</div>
    </Card>
  );
}

export default function LandlordOverviewPage() {
  const ui = useLandlordUI();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    landlordApi
      .get("/overview")
      .then((res) => setData(res.data.data))
      .catch((err) => setError(err?.response?.data?.message || "Failed to load overview"));
  }, []);

  if (error) return <div className="text-sm" style={{ color: "#ef4444" }}>{error}</div>;
  if (!data) return <div className="text-sm" style={{ color: ui.muted }}>Loading…</div>;

  return (
    <div>
      <PageHeader ui={ui} title="Platform Overview" />
      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-5">
        <Stat ui={ui} label="Tenants" value={data.totalTenants} icon={Building2} />
        <Stat ui={ui} label="Branches" value={data.totalBranches} icon={Layers} />
        <Stat ui={ui} label="Staff" value={data.totalStaff} icon={Users} />
        <Stat ui={ui} label="Patients" value={data.totalPatients} icon={HeartPulse} />
        <Stat ui={ui} label="Revenue (month)" value={`₦${data.revenue.thisMonth.toLocaleString()}`} icon={Wallet} />
      </div>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide" style={{ color: ui.muted }}>
        Tenants by status
      </h2>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {Object.entries(data.tenantsByStatus).map(([status, count]) => (
          <Card key={status} ui={ui} className="!p-4">
            <div className="mb-1">
              <Pill ui={ui} tone={status}>
                {status.replace("_", " ")}
              </Pill>
            </div>
            <div className="text-xl font-semibold">{count}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}
