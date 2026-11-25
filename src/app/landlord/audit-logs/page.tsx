"use client";

import { useEffect, useState } from "react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useLandlordUI, Card, PageHeader, Th } from "@/components/landlord/LandlordUI";

type LogRow = {
  _id: string;
  actorEmail: string;
  action: string;
  targetType?: string;
  targetId?: string;
  reason?: string;
  ip: string;
  createdAt: string;
};

export default function AuditLogsPage() {
  const ui = useLandlordUI();
  const [rows, setRows] = useState<LogRow[]>([]);

  useEffect(() => {
    landlordApi.get("/audit-logs", { params: { limit: 100 } }).then((res) => setRows(res.data.data.rows));
  }, []);

  return (
    <div>
      <PageHeader ui={ui} title="Audit Logs" />
      <Card ui={ui} className="!p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b" style={{ borderColor: ui.border }}>
              <Th ui={ui}>When</Th>
              <Th ui={ui}>Actor</Th>
              <Th ui={ui}>Action</Th>
              <Th ui={ui}>Target</Th>
              <Th ui={ui}>Reason</Th>
              <Th ui={ui}>IP</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r._id} className="border-b" style={{ borderColor: ui.border }}>
                <td className="whitespace-nowrap px-3 py-2" style={{ color: ui.muted }}>
                  {new Date(r.createdAt).toLocaleString()}
                </td>
                <td className="px-3 py-2">{r.actorEmail}</td>
                <td className="px-3 py-2">{r.action}</td>
                <td className="px-3 py-2" style={{ color: ui.muted }}>
                  {r.targetType ? `${r.targetType}:${r.targetId}` : "—"}
                </td>
                <td className="px-3 py-2" style={{ color: ui.muted }}>
                  {r.reason || "—"}
                </td>
                <td className="px-3 py-2" style={{ color: ui.muted }}>
                  {r.ip}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-sm" style={{ color: ui.muted }}>
                  No audit entries yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
