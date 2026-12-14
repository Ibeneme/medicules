"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, BadgeCheck, Building2, Clock, FileText, Hourglass, KeyRound, ShieldCheck, Users, Wallet } from "lucide-react";
import api from "@/api/services";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useTheme } from "@/contexts/theme-context";
import { useCompanyFeatures } from "@/hooks/useCompanyFeatures";
import { useAccess } from "@/hooks/useAccess";
import { Avatar, naira, type Payer } from "@/components/hmo/kit";
import { PayersTab } from "@/components/hmo/PayersTab";
import { EnrolleesTab } from "@/components/hmo/EnrolleesTab";
import { PreAuthTab } from "@/components/hmo/PreAuthTab";
import { ClaimsTab } from "@/components/hmo/ClaimsTab";

/* HMO & Insurance: payers → enrollees → PA codes → claims → remittance.
   Widget-style layout: light canvas, white rounded cards, glassy pill tabs. */

const TABS = [
  ["overview", "Overview"],
  ["payers", "HMOs"],
  ["enrollees", "Enrollees"],
  ["preauth", "Pre-auth (PA)"],
  ["claims", "Claims"],
] as const;
type Tab = (typeof TABS)[number][0];

export default function HmoPage() {
  return (
    <Suspense>
      <Hmo />
    </Suspense>
  );
}

function Hmo() {
  const { facilityId } = useFacilityId();
  const { colors, theme } = useTheme();
  const isDark = theme === "dark";
  const sp = useSearchParams();
  const router = useRouter();
  const tab = (TABS.some((t) => t[0] === sp.get("tab")) ? sp.get("tab") : "overview") as Tab;
  const go = (t: Tab) => router.replace(t === "overview" ? "?" : `?tab=${t}`);
  const [payers, setPayers] = useState<Payer[]>([]);
  const [presets, setPresets] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [paFor, setPaFor] = useState<any | null>(null);
  const { features, setFeature } = useCompanyFeatures();
  const { can } = useAccess();
  const canManage = can("settings.manage");

  const reload = useCallback(() => {
    if (!facilityId || !features?.hmo) return;
    api.get(`/companies/${facilityId}/hmo/payers`).then((r) => setPayers(r.data.data)).catch(() => {});
    api.get(`/companies/${facilityId}/hmo/summary`).then((r) => setSummary(r.data.data)).catch(() => {});
  }, [facilityId, features?.hmo]);
  useEffect(() => {
    reload();
    if (facilityId && features?.hmo) api.get(`/companies/${facilityId}/hmo/presets`).then((r) => setPresets(r.data.data)).catch(() => {});
  }, [reload, facilityId, features?.hmo]);

  const st = (s: string) => summary?.byStatus?.find((x: any) => x._id === s) ?? { n: 0, claimed: 0, paid: 0 };
  const outstanding = payers.reduce((t, p) => t + (p.outstanding ?? 0), 0);
  const paidTotal = (summary?.byStatus ?? []).reduce((t: number, x: any) => t + x.paid, 0);
  const enrollees = payers.reduce((t, p) => t + (p.enrollees ?? 0), 0);
  const bucket = (b: number) => summary?.aging?.find((x: any) => x._id === b)?.owed ?? 0;
  const withHmo = ["submitted", "queried", "approved", "partially_paid"].reduce((t, k) => t + st(k).n, 0);

  // light canvas + white cards in light mode; deep canvas + raised cards in dark mode
  const canvas = isDark ? "#0b0b0c" : "#f1f1f3";
  const cardBg = isDark ? "#18181b" : "#ffffff";
  const inner = isDark ? "rgba(255,255,255,.05)" : "#f6f6f8";
  const card = "rounded-[28px] p-5 sm:p-6";
  const head = "text-[13px] font-semibold uppercase tracking-wide";

  if (!facilityId || !features) return null;
  if (!features.hmo)
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-indigo-500/10"><ShieldCheck className="text-indigo-600" /></span>
        <h1 className="text-xl font-semibold">HMO &amp; Insurance is off</h1>
        <p className="mt-1 text-sm text-neutral-500">Turn it on to register enrollees, get PA codes and send claims to HMOs. Front Desk will then offer HMO at check-in.</p>
        {canManage ? (
          <button
            onClick={() => setFeature("hmo", true).catch(() => {})}
            className="mt-5 rounded-full bg-gradient-to-b from-indigo-500 to-indigo-700 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(79,70,229,.35)]"
          >
            Turn on HMO &amp; Insurance
          </button>
        ) : (
          <p className="mt-4 text-xs text-neutral-500">Ask your clinic admin to turn it on in Settings → Security.</p>
        )}
      </div>
    );
  return (
    <div className="mx-auto max-w-7xl px-2 py-3 sm:px-4 md:p-6">
      <div className="rounded-[34px] p-3 sm:p-5" style={{ background: canvas, color: colors.text }}>
        {/* header */}
        <div className="mb-4 flex flex-col gap-3 rounded-[28px] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6" style={{ background: cardBg }}>
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: inner }}><ShieldCheck size={20} className="text-indigo-600" /></span>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold tracking-tight sm:text-xl">HMO &amp; Insurance</h1>
              <p className="truncate text-xs text-neutral-500 sm:text-sm">Enrollees, PA codes, claims and what each HMO owes you.</p>
            </div>
          </div>
          <div className="-mx-1 overflow-x-auto px-1">
            <div className="inline-flex gap-1 rounded-full p-1" style={{ background: inner }} role="tablist">
              {TABS.map(([k, l]) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => go(k)}
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-sm transition ${tab === k ? "bg-gradient-to-b from-indigo-500 to-indigo-700 font-semibold text-white shadow-[0_4px_14px_rgba(79,70,229,.35)]" : "text-neutral-500 hover:text-neutral-900 dark:hover:text-white"}`}
                >
                  {l}
                  {k === "preauth" && summary?.pendingPA ? <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 text-[10px] text-white">{summary.pendingPA}</span> : null}
                </button>
              ))}
            </div>
          </div>
        </div>

        {tab === "overview" && (
          <div className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            {/* metrics column */}
            <section className={card} style={{ background: cardBg }}>
              <h2 className={`${head} mb-4`}>Money &amp; activity</h2>
              <div className="space-y-3">
                {[
                  { icon: Wallet, label: "Owed by HMOs", value: naira(outstanding), tone: "text-indigo-600" },
                  { icon: BadgeCheck, label: "Received so far", value: naira(paidTotal), tone: "text-emerald-600" },
                  { icon: Hourglass, label: "Claims with HMOs", value: String(withHmo), tone: "text-amber-600" },
                  { icon: Users, label: "Registered enrollees", value: String(enrollees), tone: "text-sky-600" },
                ].map(({ icon: I, label, value, tone }) => (
                  <div key={label} className="flex items-center gap-4 rounded-3xl p-3.5" style={{ background: inner }}>
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full" style={{ background: cardBg }}><I size={22} className={tone} /></span>
                    <div className="min-w-0">
                      <div className="text-sm text-neutral-500">{label}</div>
                      <div className="truncate text-2xl font-semibold tracking-tight">{value}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
              {/* aging */}
              <section className={`${card} md:col-span-2`} style={{ background: cardBg }}>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className={head}>How long HMOs have owed you</h2>
                  <button onClick={() => go("claims")} className="rounded-full border px-3 py-1 text-xs font-medium" style={{ borderColor: colors.border }}>Claims</button>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[[0, "0–30 days"], [30, "31–60 days"], [60, "61–90 days"], [90, "90+ days"]].map(([b, l]) => {
                    const v = bucket(b as number);
                    const pct = outstanding ? Math.round((v / outstanding) * 100) : 0;
                    const late = (b as number) >= 60;
                    return (
                      <div key={b} className="rounded-3xl p-4" style={{ background: inner }}>
                        <div className="flex items-center gap-1.5 text-xs text-neutral-500"><Clock size={12} /> {l}</div>
                        <div className={`mt-1 text-lg font-semibold ${late && v ? "text-red-600" : ""}`}>{naira(v)}</div>
                        <div className="mt-2 h-1.5 rounded-full bg-neutral-500/15"><div className={`h-1.5 rounded-full ${late ? "bg-red-500" : "bg-indigo-600"}`} style={{ width: `${pct}%` }} /></div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* HMOs list */}
              <section className={card} style={{ background: cardBg }}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className={head}>Your HMOs</h2>
                  <button onClick={() => go("payers")} className="rounded-full border px-3 py-1 text-xs font-medium" style={{ borderColor: colors.border }}>Manage</button>
                </div>
                {payers.length === 0 ? (
                  <div className="rounded-3xl p-5 text-center text-sm" style={{ background: inner }}>
                    <Building2 className="mx-auto mb-2 text-neutral-400" size={22} />
                    No HMOs yet. <button className="font-semibold underline" onClick={() => go("payers")}>Add one</button>
                  </div>
                ) : (
                  <ul className="space-y-1">
                    {payers.slice(0, 6).map((p) => (
                      <li key={p._id} className="flex items-center gap-3 rounded-2xl px-1 py-2">
                        <Avatar name={p.name} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{p.name}</div>
                          <div className="text-xs text-neutral-500">{p.enrollees ?? 0} enrollees · {p.coveragePercent}% cover</div>
                        </div>
                        <span className="text-sm font-semibold">{naira(p.outstanding)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* to do */}
              <section className={card} style={{ background: cardBg }}>
                <h2 className={`${head} mb-3`}>Today&apos;s to-do</h2>
                <div className="space-y-2">
                  {[
                    { icon: KeyRound, label: "PA requests waiting", n: summary?.pendingPA ?? 0, to: "preauth" as Tab },
                    { icon: FileText, label: "Draft claims to submit", n: st("draft").n, to: "claims" as Tab },
                    { icon: Hourglass, label: "Claims queried by HMO", n: st("queried").n, to: "claims" as Tab },
                  ].map(({ icon: I, label, n, to }) => (
                    <button key={label} onClick={() => go(to)} className="flex w-full items-center gap-3 rounded-3xl p-3 text-left transition hover:brightness-95" style={{ background: inner }}>
                      <span className="grid h-10 w-10 place-items-center rounded-full" style={{ background: cardBg }}><I size={16} /></span>
                      <span className="min-w-0 flex-1 text-sm">{label}</span>
                      <span className={`text-lg font-semibold ${n ? "text-indigo-600" : "text-neutral-400"}`}>{n}</span>
                      <ArrowUpRight size={14} className="text-neutral-400" />
                    </button>
                  ))}
                </div>
              </section>

              {/* how it works */}
              <section className={`${card} md:col-span-2`} style={{ background: cardBg }}>
                <h2 className={`${head} mb-3`}>How it works</h2>
                <ol className="grid gap-2 text-sm sm:grid-cols-2 xl:grid-cols-5">
                  {[
                    "Add the HMOs you're accredited with and their terms.",
                    "Register each patient's enrollee ID. Front Desk checks it at check-in.",
                    "For costly care, log a PA request and record the code.",
                    "After the visit, create the claim. The bill is split automatically.",
                    "Submit the month's claims, send the CSV, record payments.",
                  ].map((t, i) => (
                    <li key={i} className="rounded-3xl p-4" style={{ background: inner }}>
                      <span className="mb-2 grid h-7 w-7 place-items-center rounded-full bg-indigo-600 text-xs font-semibold text-white">{i + 1}</span>
                      <span className="text-neutral-600 dark:text-neutral-300">{t}</span>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          </div>
        )}

        {tab !== "overview" && (
          <div className="rounded-[28px] p-4 sm:p-6" style={{ background: cardBg }}>
            {tab === "payers" && <PayersTab facilityId={facilityId} payers={payers} presets={presets} reload={reload} />}
            {tab === "enrollees" && <EnrolleesTab facilityId={facilityId} payers={payers} onRequestPA={(c) => { setPaFor(c); go("preauth"); }} />}
            {tab === "preauth" && <PreAuthTab facilityId={facilityId} newFor={paFor} clearNew={() => setPaFor(null)} />}
            {tab === "claims" && <ClaimsTab facilityId={facilityId} payers={payers} onChange={reload} />}
          </div>
        )}
      </div>
    </div>
  );
}
