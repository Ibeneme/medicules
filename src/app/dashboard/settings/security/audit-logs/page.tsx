"use client";

import { useEffect, useState } from "react";
import { ScrollText, ShieldAlert } from "lucide-react";
import { fetchLoginLogs, fetchModuleAccessLogs } from "@/api/slices";
import { useSecurity } from "@/hooks/useSecurity";
import {
  BillingPage, Chips, DateInput, EmptyBox, FormField, Pager, Pill, SelectInput, TableCard, Th, TextInput,
  dayEndIso, dayStartIso, fmtDateTime, useBillingUI,
} from "@/components/dashboard/billing/BillingUI";

type Tab = "login" | "module-access";

export default function SecurityAuditLogsPage() {
  const { facilityId, security, dispatch } = useSecurity();
  const { border } = useBillingUI();
  const [tab, setTab] = useState<Tab>("login");
  const [userId, setUserId] = useState("");
  const [module, setModule] = useState("");
  const [success, setSuccess] = useState<"all" | "true" | "false">("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const load = (p = page) => {
    if (!facilityId) return;
    const common = {
      facilityId,
      userId: userId.trim() || undefined,
      success: success === "all" ? undefined : success === "true",
      from: from ? dayStartIso(from) : undefined,
      to: to ? dayEndIso(to) : undefined,
      page: p,
      limit: 25,
    };
    if (tab === "login") dispatch(fetchLoginLogs(common));
    else dispatch(fetchModuleAccessLogs({ ...common, module: module.trim() || undefined }));
  };

  useEffect(() => {
    setPage(1);
    load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, tab]);

  const data = tab === "login" ? security.loginLogs : security.moduleLogs;

  return (
    <BillingPage
      title="Access audit logs"
      icon={ScrollText}
      description="Every login attempt and every module-PIN access attempt, admin-only"
      loading={security.listLoading && !data.rows.length}
      loadingText="Loading logs..."
      onRefresh={() => load()}
      hideTabs
    >
      <Chips
        label="Log type"
        value={tab}
        onChange={(v) => setTab(v)}
        options={[
          { id: "login", label: "Login attempts" },
          { id: "module-access", label: "Module access attempts" },
        ]}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <FormField label="User id">
          <TextInput value={userId} onChange={(e: any) => setUserId(e.target.value)} placeholder="Mongo user id" />
        </FormField>
        {tab === "module-access" && (
          <FormField label="Module">
            <TextInput value={module} onChange={(e: any) => setModule(e.target.value)} placeholder="e.g. billing" />
          </FormField>
        )}
        <FormField label="Outcome">
          <SelectInput
            value={success}
            onChange={(v) => setSuccess(v as typeof success)}
            options={[{ value: "all", label: "All" }, { value: "true", label: "Success" }, { value: "false", label: "Failed" }]}
          />
        </FormField>
        <FormField label="From">
          <DateInput value={from} onChange={setFrom} />
        </FormField>
        <FormField label="To">
          <DateInput value={to} onChange={setTo} />
        </FormField>
      </div>
      <button
        type="button"
        onClick={() => { setPage(1); load(1); }}
        className="inline-flex items-center gap-1.5 self-start rounded-2xl px-4 py-2 text-xs font-semibold"
        style={{ border: `1px solid ${border}` }}
      >
        Apply filters
      </button>

      {!data.rows.length ? (
        <EmptyBox icon={ShieldAlert} title="No entries" hint="Attempts matching your filters will show up here." />
      ) : (
        <TableCard>
          <thead>
            <tr>
              <Th>When</Th>
              <Th>Email</Th>
              <Th>User id</Th>
              {tab === "module-access" && <Th>Module</Th>}
              <Th>Outcome</Th>
              <Th>Reason</Th>
              <Th>IP</Th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((row) => (
              <tr key={row._id} style={{ borderTop: `1px solid ${border}` }}>
                <td className="px-3 py-3 text-xs">{fmtDateTime(row.createdAt)}</td>
                <td className="px-3 py-3 text-xs">{row.email || "—"}</td>
                <td className="px-3 py-3 text-xs opacity-70">{row.userId || "—"}</td>
                {tab === "module-access" && <td className="px-3 py-3 text-xs">{row.module || "—"}</td>}
                <td className="px-3 py-3"><Pill label={row.success ? "success" : "failed"} color={row.success ? "#16a34a" : "#dc2626"} /></td>
                <td className="px-3 py-3 text-xs opacity-70">{row.reason || "—"}</td>
                <td className="px-3 py-3 text-xs opacity-70">{row.ip || "—"}</td>
              </tr>
            ))}
          </tbody>
        </TableCard>
      )}
      <Pager page={data.page} limit={data.limit} total={data.total} onPage={(p) => { setPage(p); load(p); }} />
    </BillingPage>
  );
}
