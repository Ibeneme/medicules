"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Check, Clock, Gift, Loader2, Sparkles, ShieldAlert, Star, XCircle } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useToast } from "@/contexts/toast-context";
import { useTheme } from "@/contexts/theme-context";
import {
  cancelSubscription,
  fetchPlans,
  fetchSubscription,
  startTrial,
  subscribePlan,
  type PlanDef,
  type PlanTier,
} from "@/api/slices/subscriptionSlice";
import { CTA_RADIUS } from "@/components/ui/items";

/* My Plan & AI Usage — the facility's own SaaS plan, backed by /companies/:id/subscription. */

const naira = (n: number) => `₦${n.toLocaleString()}`;
const STATUS: Record<string, string> = {
  active: "bg-green-100 text-green-700 border-green-300",
  trialing: "bg-blue-100 text-blue-700 border-blue-300",
  past_due: "bg-yellow-100 text-yellow-800 border-yellow-300",
  cancelled: "bg-red-100 text-red-700 border-red-300",
};

export default function SubscriptionPage() {
  const dispatch = useAppDispatch();
  const { facilityId } = useFacilityId();
  const { user } = useAppSelector((s) => s.auth);
  const { plans, current, loading, working } = useAppSelector((s) => s.subscription);
  const { showToast } = useToast();
  const { theme, primaryColor } = useTheme();
  const isDark = theme === "dark";

  const [pendingTier, setPendingTier] = useState<PlanTier | null>(null);

  useEffect(() => {
    if (!facilityId) return;
    dispatch(fetchPlans({ facilityId }));
    dispatch(fetchSubscription({ facilityId }));
  }, [facilityId, dispatch]);

  async function choose(tier: PlanTier) {
    if (!facilityId) return;
    const email = user?.email;
    if (!email) return showToast("We couldn't find your account email", "error");
    setPendingTier(tier);
    const res = await dispatch(subscribePlan({ facilityId, tier, email }));
    setPendingTier(null);
    if (subscribePlan.fulfilled.match(res)) {
      const r = res.payload;
      if (r.authorizationUrl) {
        window.location.href = r.authorizationUrl; // Paystack checkout
      } else {
        showToast("Plan updated", "success");
        dispatch(fetchSubscription({ facilityId }));
      }
    } else {
      showToast((res.payload as string) || "Could not start the subscription", "error");
    }
  }

  async function trial(tier: PlanTier) {
    if (!facilityId) return;
    setPendingTier(tier);
    const res = await dispatch(startTrial({ facilityId, tier }));
    setPendingTier(null);
    if (startTrial.fulfilled.match(res)) {
      showToast(`Your free trial is on — enjoy everything in this plan until ${new Date(res.payload.trialEndsAt).toLocaleDateString()}`, "success");
      dispatch(fetchSubscription({ facilityId }));
    } else showToast((res.payload as string) || "Could not start the free trial", "error");
  }

  async function cancel() {
    if (!facilityId) return;
    const res = await dispatch(cancelSubscription({ facilityId }));
    if (cancelSubscription.fulfilled.match(res)) {
      showToast("Your plan will not renew after this period", "success");
      dispatch(fetchSubscription({ facilityId }));
    } else {
      showToast((res.payload as string) || "Could not cancel", "error");
    }
  }

  const card = isDark ? "bg-neutral-900 border-neutral-800" : "bg-white border-neutral-200";
  const usagePct = current ? Math.min(100, Math.round((current.usage.aiThisMonth / Math.max(1, current.usage.aiMonthlyRequests)) * 100)) : 0;
  const usageColor = usagePct >= 100 ? "#dc2626" : usagePct >= 80 ? "#d97706" : primaryColor;

  return (
    <div className="mx-auto max-w-6xl p-3 sm:p-4 md:p-6">
      <h1 className="mb-1 text-xl font-semibold">My Plan &amp; AI Usage</h1>
      <p className="mb-6 text-sm text-neutral-500">Your facility&apos;s subscription, billed in Naira. AI helpers are included up to your monthly limit.</p>

      {/* current plan + usage */}
      {loading && !current ? (
        <div className="flex justify-center py-10"><Loader2 className="animate-spin text-neutral-400" /></div>
      ) : current ? (
        <section className={`mb-8 rounded-2xl border p-5 ${card}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BadgeCheck size={22} style={{ color: primaryColor }} />
              <div>
                <div className="text-lg font-semibold">{current.plan.name}</div>
                <div className="text-xs text-neutral-500">{naira(current.plan.priceNairaMonthly)}/month</div>
              </div>
              <span className={`rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${STATUS[current.status] ?? ""}`}>{current.status.replace("_", " ")}</span>
            </div>
            {current.status === "active" && !current.cancelAtPeriodEnd && (
              <button onClick={cancel} disabled={working} className="flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs text-neutral-500 hover:text-red-500">
                <XCircle size={14} /> Cancel renewal
              </button>
            )}
          </div>

          {current.cancelAtPeriodEnd && (
            <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-yellow-50 p-2 text-xs text-yellow-800">
              <ShieldAlert size={14} /> Your plan won&apos;t renew. Access continues until {new Date(current.currentPeriodEnd).toLocaleDateString()}.
            </div>
          )}

          {/* AI usage meter */}
          <div className="mt-5">
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 text-neutral-500"><Sparkles size={14} /> AI helpers this month</span>
              <span className="font-medium">{current.usage.aiThisMonth.toLocaleString()} / {current.usage.aiMonthlyRequests.toLocaleString()}</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-500/15">
              <div className="h-full rounded-full transition-all" style={{ width: `${usagePct}%`, background: usageColor }} />
            </div>
            {usagePct >= 80 && (
              <p className="mt-1.5 text-xs" style={{ color: usageColor }}>
                {usagePct >= 100 ? "You've reached this month's AI limit — upgrade to keep using the AI helpers." : "You're close to this month's AI limit."}
              </p>
            )}
            <p className="mt-1 text-xs text-neutral-400">Renews {new Date(current.currentPeriodEnd).toLocaleDateString()}</p>
          </div>
        </section>
      ) : null}

      {/* plans */}
      <div className="mb-4 text-center">
        <h2 className="text-lg font-semibold sm:text-xl">Pick the plan that grows with your clinic</h2>
        <p className="mt-1 text-sm text-neutral-500">
          {current?.trialAvailable
            ? `Try any plan free for ${current.trialDays ?? 14} days — full access, no card needed.`
            : "Prices in Naira, billed monthly. Upgrade or switch any time."}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {plans.map((p: PlanDef) => {
          const isCurrent = current?.tier === p.tier;
          const busy = pendingTier === p.tier;
          const perks = p.perks?.length ? p.perks : p.highlights ?? [];
          return (
            <div
              key={p.tier}
              className={`relative flex flex-col rounded-2xl border p-5 sm:p-6 ${card} ${isCurrent || p.popular ? "ring-2" : ""}`}
              style={isCurrent || p.popular ? ({ ["--tw-ring-color" as any]: primaryColor } as React.CSSProperties) : undefined}
            >
              {p.popular && (
                <span className="absolute -top-3 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold text-white" style={{ background: primaryColor }}>
                  <Star size={12} /> Most popular
                </span>
              )}
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-lg font-semibold">{p.name}</span>
                {isCurrent && (
                  <span className="rounded-full px-2 py-0.5 text-[11px] font-medium text-white" style={{ background: primaryColor }}>
                    {current?.status === "trialing" ? "On trial" : "Current"}
                  </span>
                )}
              </div>
              {p.tagline && <p className="mb-3 text-sm text-neutral-500">{p.tagline}</p>}
              <div className="mb-4 text-3xl font-bold">
                {naira(p.priceNairaMonthly)}<span className="text-sm font-normal text-neutral-400">/month</span>
              </div>
              <ul className="mb-4 space-y-2 text-sm">
                {perks.map((h, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check size={16} className="mt-0.5 shrink-0" style={{ color: primaryColor }} />
                    <span className={h.endsWith(":") ? "font-semibold" : "text-neutral-500"}>{h}</span>
                  </li>
                ))}
                <li className="flex items-start gap-2 text-neutral-500">
                  <Check size={16} className="mt-0.5 shrink-0" style={{ color: primaryColor }} />
                  {p.aiMonthlyRequests === -1 ? "Unlimited" : p.aiMonthlyRequests.toLocaleString()} AI requests/month · {p.maxBranches === -1 ? "unlimited" : p.maxBranches} branch{p.maxBranches === 1 ? "" : "es"} · {p.maxStaff === -1 ? "unlimited" : p.maxStaff} staff
                </li>
              </ul>
              {p.comingSoon && p.comingSoon.length > 0 && (
                <div className="mb-5 rounded-xl border border-dashed p-3" style={{ borderColor: `${primaryColor}66` }}>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: primaryColor }}>
                    <Clock size={13} /> Coming soon — included
                  </div>
                  <ul className="space-y-1.5 text-sm text-neutral-500">
                    {p.comingSoon.map((c, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Sparkles size={14} className="mt-0.5 shrink-0" style={{ color: primaryColor }} /> {c}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-auto flex flex-col gap-2">
                {current?.trialAvailable && !isCurrent && (
                  <button
                    onClick={() => trial(p.tier)}
                    disabled={working || busy}
                    className="flex items-center justify-center gap-1.5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                    style={{ background: primaryColor, borderRadius: CTA_RADIUS }}
                  >
                    {busy ? <Loader2 size={15} className="animate-spin" /> : <Gift size={15} />}
                    Start {current.trialDays ?? 14}-day free trial
                  </button>
                )}
                <button
                  onClick={() => choose(p.tier)}
                  disabled={(isCurrent && current?.status === "active") || working || busy}
                  className="flex items-center justify-center gap-1.5 border py-2.5 text-sm font-medium disabled:opacity-50"
                  style={{
                    borderRadius: CTA_RADIUS,
                    borderColor: primaryColor,
                    color: current?.trialAvailable && !isCurrent ? primaryColor : "#fff",
                    background: current?.trialAvailable && !isCurrent ? "transparent" : isCurrent && current?.status === "active" ? "#9ca3af" : primaryColor,
                  }}
                >
                  {busy && !current?.trialAvailable ? <Loader2 size={15} className="animate-spin" /> : null}
                  {isCurrent && current?.status === "active"
                    ? "Current plan"
                    : isCurrent
                      ? "Subscribe to keep it"
                      : current && current.status === "active" && current.plan.priceNairaMonthly > p.priceNairaMonthly
                        ? "Switch"
                        : "Subscribe"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-center text-xs text-neutral-400">
        All prices in Nigerian Naira. No setup fees. Your patient records stay yours on every plan.
      </p>
    </div>
  );
}
