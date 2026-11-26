"use client";

import { useEffect, useState } from "react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useTheme } from "@/contexts/theme-context";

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
  const { colors } = useTheme();
  const [rows, setRows] = useState<LogRow[]>([]);

  useEffect(() => {
    landlordApi
      .get("/audit-logs", { params: { limit: 100 } })
      .then((res) => setRows(res.data.data.rows));
  }, []);

  return (
    <div
      className="min-h-screen p-4 md:p-6"
      style={{ backgroundColor: colors.shadeBgSecond }}
    >
      <div className="mx-auto max-w-[1400px] space-y-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: colors.text }}>
            Audit Logs
          </h1>
          <p className="text-sm" style={{ color: colors.text, opacity: 0.5 }}>
            Every sensitive action taken by a landlord admin, in order.
          </p>
        </div>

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
                <th className="px-4 py-3 text-left font-medium">When</th>
                <th className="px-4 py-3 text-left font-medium">Actor</th>
                <th className="px-4 py-3 text-left font-medium">Action</th>
                <th className="px-4 py-3 text-left font-medium">Target</th>
                <th className="px-4 py-3 text-left font-medium">Reason</th>
                <th className="px-4 py-3 text-left font-medium">IP</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r._id}
                  style={{ borderBottom: `1px solid ${colors.border}` }}
                >
                  <td
                    className="whitespace-nowrap px-4 py-2.5"
                    style={{ color: colors.text, opacity: 0.6 }}
                  >
                    {new Date(r.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5" style={{ color: colors.text }}>
                    {r.actorEmail}
                  </td>
                  <td className="px-4 py-2.5" style={{ color: colors.text }}>
                    {r.action}
                  </td>
                  <td
                    className="px-4 py-2.5"
                    style={{ color: colors.text, opacity: 0.6 }}
                  >
                    {r.targetType ? `${r.targetType}:${r.targetId}` : "—"}
                  </td>
                  <td
                    className="px-4 py-2.5"
                    style={{ color: colors.text, opacity: 0.6 }}
                  >
                    {r.reason || "—"}
                  </td>
                  <td
                    className="px-4 py-2.5"
                    style={{ color: colors.text, opacity: 0.6 }}
                  >
                    {r.ip}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm"
                    style={{ color: colors.text, opacity: 0.45 }}
                  >
                    No audit entries yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
