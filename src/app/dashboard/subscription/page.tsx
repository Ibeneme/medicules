"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Calendar,
  Check,
  Clock,
  CreditCard,
  Loader2,
  Lock,
  RefreshCcw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useTheme } from "@/contexts/theme-context";
import { useToast } from "@/contexts/toast-context";
import { useSubscription } from "@/contexts/subscription-context";
import { getErrorMessage } from "@/api/services";
import {
  fetchPublicPricingPlans,
  type PublicPricingPlan,
} from "@/lib/landlord/public-pricing-api";
import {
  cancelAutoRenew,
  cancelPlanSwitch,
  fetchTenantPayments,
  initializeRenewal,
  initializeTenantSubscriptionPayment,
  queuePlanSwitch,
  retryTenantPayment,
  type TenantPaymentRow,
} from "@/lib/landlord/tenant-subscription-api";

const MAX_EXTRA_SEATS = 50;
const PAGE_SIZE = 8;

function formatMoney(n: number, currency: string) {
  const symbol = currency === "NGN" ? "₦" : `${currency} `;
  return `${symbol}${Math.round(n).toLocaleString()}`;
}

function formatDate(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getPlanGridClass(count: number) {
  if (count <= 1) return "grid-cols-1 max-w-xl";
  if (count === 2) return "grid-cols-1 md:grid-cols-2";
  if (count === 3) return "grid-cols-1 md:grid-cols-3";
  return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";
}

const STATUS_COPY: Record<
  string,
  { label: string; tone: "ok" | "warning" | "danger" }
> = {
  trialing: { label: "Free trial", tone: "ok" },
  active: { label: "Active", tone: "ok" },
  grace_period: { label: "Grace period", tone: "warning" },
  read_only: { label: "Read-only", tone: "danger" },
  locked: { label: "Locked — payment required", tone: "danger" },
  purged: { label: "Data purged", tone: "danger" },
  suspended: { label: "Suspended", tone: "danger" },
};

const PAYMENT_TABS = [
  { key: "all", label: "All" },
  { key: "success", label: "Successful" },
  { key: "pending", label: "Pending" },
  { key: "failed", label: "Failed" },
] as const;

const PAYMENT_STATUS_BADGE: Record<string, { bg: string; text: string }> = {
  success: { bg: "rgba(34,197,94,0.14)", text: "#16a34a" },
  pending: { bg: "rgba(245,158,11,0.16)", text: "#d97706" },
  failed: { bg: "rgba(239,68,68,0.16)", text: "#dc2626" },
  refunded: { bg: "rgba(107,114,128,0.16)", text: "#4b5563" },
};

export default function SubscriptionPage() {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { status, loading, refresh, daysLeft, daysLeftLabel } =
    useSubscription();

  const [publicPlans, setPublicPlans] = useState<PublicPricingPlan[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);

  const [selectedPlanCode, setSelectedPlanCode] = useState<string | null>(null);
  const [durationKey, setDurationKey] = useState<string | null>(null);
  const [extraSeats, setExtraSeats] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancellingAutoRenew, setCancellingAutoRenew] = useState(false);
  const [renewing, setRenewing] = useState(false);

  const [paymentsTab, setPaymentsTab] =
    useState<(typeof PAYMENT_TABS)[number]["key"]>("all");
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [payments, setPayments] = useState<{
    rows: TenantPaymentRow[];
    total: number;
  } | null>(null);
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  // Load full public pricing plans from /landlord-public/pricing as well so full features/durations are always available
  useEffect(() => {
    let active = true;
    setPlansLoading(true);
    fetchPublicPricingPlans()
      .then((plans) => {
        if (!active) return;
        const sorted = [...(plans || [])].sort(
          (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
        );
        setPublicPlans(sorted);
      })
      .catch((err) => {
        console.warn(
          "[SubscriptionPage] fetchPublicPricingPlans fallback:",
          err,
        );
      })
      .finally(() => {
        if (active) setPlansLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const allPlans = useMemo(() => {
    const source = publicPlans.length > 0 ? publicPlans : status?.plans || [];
    return [...source].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }, [publicPlans, status]);

  const selectablePlans = useMemo(
    () => allPlans.filter((p) => !p.isCustomPricing).slice(0, 4),
    [allPlans],
  );

  const customPlan = useMemo(
    () => allPlans.find((p) => p.isCustomPricing),
    [allPlans],
  );

  // Seed the plan picker from the current (or queued) plan once plans & status are ready.
  useEffect(() => {
    if (!selectablePlans.length || selectedPlanCode !== null) return;
    const sub = status?.subscription;
    const seedCode = sub?.pending?.planCode || sub?.planCode;
    const seedDuration = sub?.pending?.durationKey || sub?.durationKey;
    const seedSeats = sub?.pending
      ? sub.pending.extraSeats
      : (sub?.extraSeats ?? 0);

    const initialPlan =
      selectablePlans.find((p) => p.code === seedCode) || selectablePlans[0];

    if (initialPlan) {
      setSelectedPlanCode(initialPlan.code);
      setDurationKey(
        (seedDuration &&
          initialPlan.durations.some((d) => d.key === seedDuration) &&
          seedDuration) ||
          initialPlan.durations[0]?.key ||
          null,
      );
      setExtraSeats(seedSeats || 0);
    }
  }, [selectablePlans, status, selectedPlanCode]);

  const loadPayments = async (page = paymentsPage, tab = paymentsTab) => {
    setPaymentsLoading(true);
    try {
      const data = await fetchTenantPayments({
        status: tab,
        page,
        limit: PAGE_SIZE,
      });
      setPayments({ rows: data.rows, total: data.total });
    } catch (err) {
      showToast(
        getErrorMessage(err, "Could not load billing history"),
        "error",
      );
    } finally {
      setPaymentsLoading(false);
    }
  };

  useEffect(() => {
    loadPayments(1, paymentsTab);
    setPaymentsPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentsTab]);

  const selectedPlan: PublicPricingPlan | undefined = selectablePlans.find(
    (p) => p.code === selectedPlanCode,
  );
  const selectedDuration = selectedPlan?.durations.find(
    (d) => d.key === durationKey,
  );

  const seatCost = useMemo(() => {
    const cfg = selectedPlan?.extraSeatConfig;
    if (!cfg?.enabled || extraSeats <= 0) return 0;
    const bundleQty = cfg.bundleSeatCount || 0;
    const bundlePrice = cfg.bundleSeatPrice || 0;
    const monthly =
      bundleQty > 0 && bundlePrice > 0
        ? Math.floor(extraSeats / bundleQty) * bundlePrice +
          (extraSeats % bundleQty) * cfg.extraSeatPrice
        : extraSeats * cfg.extraSeatPrice;
    return Math.round(monthly * (selectedDuration?.months || 1));
  }, [selectedPlan, selectedDuration, extraSeats]);

  const total = (selectedDuration?.price || 0) + seatCost;
  const currentStatusCopy = status ? STATUS_COPY[status.status] : undefined;

  // NOTE: the backend returns `{ status: 'active', subscription: null, plans }` as a
  // fallback for a company that has no TenantSubscription document yet, so `status`
  // alone is not enough to tell whether the tenant actually has a paid/active period.
  // `sub`/`pending` must be resolved first, and `hasPaidPeriod` must require a real
  // subscription record — otherwise a brand-new tenant with no plan at all would see
  // the "queue switch" CTA instead of "Pay"/"Subscribe".
  const sub = status?.subscription;
  const pending = sub?.pending;
  const hasPaidPeriod =
    !!sub &&
    (status?.status === "active" ||
      status?.status === "grace_period" ||
      status?.status === "read_only");

  const isCurrentSelection =
    !!sub &&
    selectedPlanCode === sub.planCode &&
    (durationKey || undefined) === sub.durationKey &&
    extraSeats === (sub.extraSeats || 0);
  const isPendingSelection =
    !!pending &&
    selectedPlanCode === pending.planCode &&
    (durationKey || undefined) === pending.durationKey &&
    extraSeats === pending.extraSeats;

  const handleSelectPlan = (plan: PublicPricingPlan) => {
    setSelectedPlanCode(plan.code);
    const matchingDuration = plan.durations.find((d) => d.key === durationKey);
    setDurationKey(
      matchingDuration ? matchingDuration.key : plan.durations[0]?.key || null,
    );
  };

  const handleSeats = (value: number) => {
    if (Number.isNaN(value)) return;
    setExtraSeats(Math.min(MAX_EXTRA_SEATS, Math.max(0, Math.floor(value))));
  };

  const handleCheckout = async () => {
    if (!selectedPlan || !selectedDuration) return;
    setSubmitting(true);
    try {
      const { authorizationUrl } = await initializeTenantSubscriptionPayment({
        planCode: selectedPlan.code,
        durationKey: selectedDuration.key,
        extraSeats,
      });
      if (typeof window !== "undefined" && authorizationUrl)
        window.location.href = authorizationUrl;
    } catch (err) {
      showToast(getErrorMessage(err, "Could not start checkout"), "error");
      setSubmitting(false);
    }
  };

  const handleQueueSwitch = async () => {
    if (!selectedPlan || !selectedDuration) return;
    setSubmitting(true);
    try {
      await queuePlanSwitch({
        planCode: selectedPlan.code,
        durationKey: selectedDuration.key,
        extraSeats,
      });
      showToast(
        `Queued a switch to ${selectedPlan.name} for your next payment.`,
        "success",
      );
      refresh();
    } catch (err) {
      showToast(
        getErrorMessage(err, "Could not queue that plan switch"),
        "error",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelSwitch = async () => {
    setCancelling(true);
    try {
      await cancelPlanSwitch();
      showToast("Queued plan switch cancelled.", "success");
      refresh();
    } catch (err) {
      showToast(
        getErrorMessage(err, "Could not cancel the queued switch"),
        "error",
      );
    } finally {
      setCancelling(false);
    }
  };

  const handleCancelAutoRenew = async () => {
    setCancellingAutoRenew(true);
    try {
      await cancelAutoRenew();
      showToast(
        "Automatic renewal turned off. You'll need to renew manually from now on.",
        "success",
      );
      refresh();
    } catch (err) {
      showToast(
        getErrorMessage(err, "Could not turn off automatic renewal"),
        "error",
      );
    } finally {
      setCancellingAutoRenew(false);
    }
  };

  const handleRenew = async () => {
    setRenewing(true);
    try {
      const { authorizationUrl } = await initializeRenewal();
      if (typeof window !== "undefined" && authorizationUrl)
        window.location.href = authorizationUrl;
    } catch (err) {
      showToast(getErrorMessage(err, "Could not start renewal"), "error");
      setRenewing(false);
    }
  };

  const handleRetry = async (paymentId: string) => {
    setRetryingId(paymentId);
    try {
      const { authorizationUrl } = await retryTenantPayment(paymentId);
      if (typeof window !== "undefined" && authorizationUrl)
        window.location.href = authorizationUrl;
    } catch (err) {
      showToast(getErrorMessage(err, "Could not retry this payment"), "error");
      setRetryingId(null);
    }
  };

  if (loading && plansLoading && !allPlans.length) {
    return (
      <div
        className="flex items-center justify-center py-24"
        style={{ color: colors.text }}
      >
        <Loader2 className="h-6 w-6 animate-spin opacity-60" />
      </div>
    );
  }

  const renewLabel = pending
    ? `Pay & switch to ${pending.planName}`
    : sub
      ? `Renew ${sub.planName || sub.planCode}`
      : "Renew";

  return (
    <div
      className="mx-auto max-w-6xl px-4 py-8 sm:px-6"
      style={{ color: colors.text }}
    >
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Subscription &amp; billing</h1>
        <p className="text-sm opacity-60">
          Manage your plan, compare full pricing and features, switch for next
          cycle, renew, and review past payments.
        </p>
      </div>

      {/* ── 1. Current plan status ──────────────────────────────────────────── */}
      <section
        className="mb-8 rounded-3xl border p-6"
        style={{ borderColor: colors.border, backgroundColor: colors.shadeBg }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide"
                style={{
                  backgroundColor:
                    currentStatusCopy?.tone === "danger"
                      ? "rgba(239,68,68,0.14)"
                      : currentStatusCopy?.tone === "warning"
                        ? "rgba(245,158,11,0.16)"
                        : "rgba(34,197,94,0.14)",
                  color:
                    currentStatusCopy?.tone === "danger"
                      ? "#dc2626"
                      : currentStatusCopy?.tone === "warning"
                        ? "#d97706"
                        : "#16a34a",
                }}
              >
                {sub ? currentStatusCopy?.label || "No plan" : "No plan"}
              </span>
              {daysLeft !== null && daysLeftLabel && (
                <span className="flex items-center gap-1 text-xs opacity-60">
                  <Clock size={12} />
                  {daysLeft} day{daysLeft === 1 ? "" : "s"} until{" "}
                  {daysLeftLabel}
                </span>
              )}
            </div>
            <h2 className="mt-2 text-lg font-bold">
              {sub ? sub.planName || sub.planCode : "No active billing plan"}
              {sub?.durationKey && (
                <span className="ml-1 text-sm font-medium opacity-60">
                  · {sub.durationKey}
                </span>
              )}
            </h2>
            {sub?.extraSeats ? (
              <p className="text-xs opacity-60">
                {sub.extraSeats} extra seat{sub.extraSeats === 1 ? "" : "s"}
              </p>
            ) : null}
            {sub?.currentPeriodEnd && (
              <p className="mt-1 flex items-center gap-1.5 text-xs opacity-60">
                <Calendar size={12} /> Current period ends{" "}
                {formatDate(sub.currentPeriodEnd)}
              </p>
            )}
          </div>

          {sub && (
            <button
              type="button"
              onClick={handleRenew}
              disabled={renewing || status?.status === "purged"}
              className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50"
              style={{ backgroundColor: colors.primary }}
            >
              {renewing ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <RefreshCcw size={15} />
              )}
              {renewLabel}
            </button>
          )}
        </div>

        {pending && (
          <div
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm"
            style={{
              backgroundColor: `${colors.primary}0d`,
              border: `1px solid ${colors.primary}33`,
            }}
          >
            <span>
              <Sparkles
                size={14}
                className="mr-1.5 inline"
                style={{ color: colors.primary }}
              />
              Scheduled for your next payment: <b>{pending.planName}</b>
              {pending.durationKey && <> · {pending.durationKey}</>}
              {pending.extraSeats ? (
                <> · {pending.extraSeats} extra seats</>
              ) : null}
            </span>
            <button
              type="button"
              onClick={handleCancelSwitch}
              disabled={cancelling}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: colors.shadeBgSecond,
                color: colors.text,
              }}
            >
              {cancelling ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <XCircle size={12} />
              )}
              Cancel queued switch
            </button>
          </div>
        )}

        {!sub && (
          <p className="mt-3 text-xs opacity-60">
            You don&apos;t have an active subscription yet. Pick a plan below
            to get started.
          </p>
        )}

        {sub && (
          <div
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm"
            style={{
              backgroundColor: colors.shadeBgSecond,
              border: `1px solid ${colors.border}`,
            }}
          >
            <span className="flex items-center gap-2">
              <CreditCard size={15} style={{ color: colors.primary }} />
              {sub.autoRenew ? (
                <span>
                  Automatic renewal is <b>on</b>
                  {sub.paystackCardBank || sub.paystackCardLast4 ? (
                    <>
                      {" "}
                      —{" "}
                      {sub.paystackCardBank ? `${sub.paystackCardBank} ` : ""}
                      card
                      {sub.paystackCardLast4
                        ? ` ending ${sub.paystackCardLast4}`
                        : ""}{" "}
                      will be charged automatically on your renewal date.
                    </>
                  ) : (
                    " — your card will be charged automatically on your renewal date."
                  )}
                </span>
              ) : (
                <span>
                  Automatic renewal is <b>off</b>
                  {sub.paystackAuthorizationChannel === "bank_transfer"
                    ? " — bank transfer payments can't be auto-debited, so you'll need to pay manually each cycle. We'll email you before it's due."
                    : " — you'll need to pay manually each cycle. We'll email you before it's due."}
                </span>
              )}
            </span>
            {sub.autoRenew && (
              <button
                type="button"
                onClick={handleCancelAutoRenew}
                disabled={cancellingAutoRenew}
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: colors.bg,
                  color: colors.text,
                }}
              >
                {cancellingAutoRenew ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <XCircle size={12} />
                )}
                Cancel automatic renewal
              </button>
            )}
          </div>
        )}

        {status?.status === "grace_period" && sub?.graceEndsAt && (
          <p
            className="mt-3 flex items-center gap-1.5 text-xs"
            style={{ color: "#d97706" }}
          >
            <AlertTriangle size={13} /> Renew before{" "}
            {formatDate(sub.graceEndsAt)} to avoid losing write access.
          </p>
        )}
        {status?.status === "read_only" && sub?.readOnlyEndsAt && (
          <p
            className="mt-3 flex items-center gap-1.5 text-xs"
            style={{ color: "#dc2626" }}
          >
            <Lock size={13} /> Writes are disabled. Renew before{" "}
            {formatDate(sub.readOnlyEndsAt)} — after that all clinical data for
            this account is permanently deleted.
          </p>
        )}
        {status?.status === "purged" && (
          <p className="mt-3 text-xs" style={{ color: "#dc2626" }}>
            This account&apos;s clinical data has been permanently deleted.
            Contact support if you believe this is an error.
          </p>
        )}
      </section>

      {/* ── 2. Full pricing plans (1 to 4 plans) ───────────────────────────── */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Pricing plans</h2>
          <p className="text-xs opacity-60">
            Full pricing, billing cycles, seat allowances, and included
            features.
          </p>
        </div>
      </div>

      <div className={`grid gap-5 ${getPlanGridClass(selectablePlans.length)}`}>
        {selectablePlans.map((plan) => {
          const isSelected = plan.code === selectedPlanCode;
          const isCurrentPlan = sub?.planCode === plan.code;
          const activeTier =
            plan.durations.find((d) => d.key === durationKey) ||
            plan.durations[0];

          return (
            <button
              key={plan.id || plan.code}
              type="button"
              onClick={() => handleSelectPlan(plan)}
              className="relative flex flex-col justify-between rounded-3xl border-2 p-6 text-left transition"
              style={{
                borderColor: isSelected ? colors.primary : colors.border,
                backgroundColor: isSelected
                  ? `${colors.primary}0d`
                  : colors.shadeBg,
                boxShadow: isSelected
                  ? `0 12px 28px -12px ${colors.primary}55`
                  : undefined,
              }}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 pr-6">
                  {plan.badge && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                      style={{ backgroundColor: colors.primary, color: "#fff" }}
                    >
                      <Sparkles size={10} /> {plan.badge}
                    </span>
                  )}
                  {isCurrentPlan && (
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                      style={{
                        backgroundColor: colors.shadeBgSecond,
                        color: colors.text,
                      }}
                    >
                      Current plan
                    </span>
                  )}
                </div>

                <h3 className="mt-3 text-lg font-bold">{plan.name}</h3>
                <p className="mt-1 text-xs leading-relaxed opacity-65">
                  {plan.description || plan.tagline}
                </p>

                {/* Primary price for active duration */}
                {activeTier && (
                  <div
                    className="mt-4 rounded-2xl p-3.5"
                    style={{
                      backgroundColor: isSelected
                        ? `${colors.primary}14`
                        : colors.shadeBgSecond,
                    }}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-2xl font-extrabold tracking-tight tabular-nums">
                        {formatMoney(activeTier.price, plan.currency)}
                      </span>
                      <span className="text-xs font-semibold opacity-70">
                        {activeTier.label}
                      </span>
                    </div>
                    {activeTier.discountPercent ? (
                      <p
                        className="mt-1 text-[11px] font-semibold"
                        style={{ color: colors.primary }}
                      >
                        Includes {activeTier.discountPercent}% discount
                      </p>
                    ) : null}
                  </div>
                )}

                {/* All duration prices */}
                {plan.durations.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {plan.durations.map((d) => {
                      const matchesCurrent = d.key === activeTier?.key;
                      return (
                        <span
                          key={d.key}
                          className="rounded-lg px-2.5 py-1 text-[11px] font-semibold tabular-nums"
                          style={{
                            backgroundColor: matchesCurrent
                              ? `${colors.primary}22`
                              : colors.shadeBgSecond,
                            color: matchesCurrent
                              ? colors.primary
                              : colors.text,
                            opacity: matchesCurrent ? 1 : 0.75,
                          }}
                        >
                          {d.label}: {formatMoney(d.price, plan.currency)}
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Seat & trial summary */}
                <div
                  className="mt-4 space-y-1 rounded-2xl border p-3 text-[11px] tabular-nums"
                  style={{
                    borderColor: colors.border,
                    backgroundColor: colors.shadeBgSecond,
                  }}
                >
                  {plan.extraSeatConfig?.enabled && (
                    <>
                      <div className="flex justify-between">
                        <span className="opacity-65">Included seats</span>
                        <span className="font-semibold">
                          {plan.extraSeatConfig.includedSeats} seats
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="opacity-65">Extra seat rate</span>
                        <span className="font-semibold">
                          {formatMoney(
                            plan.extraSeatConfig.extraSeatPrice,
                            plan.currency,
                          )}
                          /seat/mo
                        </span>
                      </div>
                      {plan.extraSeatConfig.bundleSeatCount &&
                      plan.extraSeatConfig.bundleSeatPrice ? (
                        <div className="flex justify-between">
                          <span className="opacity-65">Seat bundle</span>
                          <span className="font-semibold">
                            {plan.extraSeatConfig.bundleSeatCount} seats for{" "}
                            {formatMoney(
                              plan.extraSeatConfig.bundleSeatPrice,
                              plan.currency,
                            )}
                            /mo
                          </span>
                        </div>
                      ) : null}
                    </>
                  )}
                  {plan.trialDurationDays ? (
                    <div className="flex justify-between">
                      <span className="opacity-65">Free trial</span>
                      <span className="font-semibold">
                        {plan.trialDurationDays} days
                      </span>
                    </div>
                  ) : null}
                </div>

                {/* Full features list */}
                {plan.features?.length ? (
                  <ul className="mt-4 space-y-2 text-xs">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check
                          size={14}
                          className="mt-0.5 shrink-0"
                          style={{ color: colors.primary }}
                        />
                        <span className="opacity-80 leading-snug">{feat}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>

              <div
                className="mt-5 flex items-center justify-between border-t pt-3.5 text-xs font-semibold"
                style={{ borderColor: colors.border }}
              >
                <span
                  style={{
                    color: isSelected ? colors.primary : colors.text,
                    opacity: isSelected ? 1 : 0.7,
                  }}
                >
                  {isSelected ? "Selected plan" : plan.ctaText || "Select plan"}
                </span>
              </div>

              <span
                className="absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full border transition"
                style={{
                  borderColor: isSelected ? colors.primary : colors.border,
                  backgroundColor: isSelected ? colors.primary : "transparent",
                }}
              >
                {isSelected && <Check size={13} className="text-white" />}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── 3. Duration, seats & order summary ─────────────────────────────── */}
      {selectedPlan && (
        <div
          className="mt-6 grid grid-cols-1 gap-6 rounded-3xl border p-6 lg:grid-cols-12"
          style={{
            borderColor: colors.border,
            backgroundColor: colors.shadeBg,
          }}
        >
          <div className="space-y-6 lg:col-span-7">
            <div>
              <p className="text-sm font-bold">Billing duration</p>
              <p className="text-xs opacity-60">
                Switch between billing periods to update plan pricing.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {selectedPlan.durations.map((d) => {
                  const active = durationKey === d.key;
                  return (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => setDurationKey(d.key)}
                      className="rounded-xl px-3.5 py-2 text-xs font-semibold transition tabular-nums"
                      style={{
                        backgroundColor: active
                          ? colors.primary
                          : colors.shadeBgSecond,
                        color: active ? "#fff" : colors.text,
                      }}
                    >
                      {d.label} · {formatMoney(d.price, selectedPlan.currency)}
                      {d.discountPercent ? ` (save ${d.discountPercent}%)` : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedPlan.extraSeatConfig?.enabled && (
              <div>
                <p className="text-sm font-bold">Extra seats</p>
                <p className="text-xs opacity-60 tabular-nums">
                  {selectedPlan.extraSeatConfig.includedSeats} included ·{" "}
                  {formatMoney(
                    selectedPlan.extraSeatConfig.extraSeatPrice,
                    selectedPlan.currency,
                  )}
                  /seat/mo
                  {selectedPlan.extraSeatConfig.bundleSeatCount &&
                  selectedPlan.extraSeatConfig.bundleSeatPrice
                    ? ` · ${selectedPlan.extraSeatConfig.bundleSeatCount} seats bundle = ${formatMoney(selectedPlan.extraSeatConfig.bundleSeatPrice, selectedPlan.currency)}/mo`
                    : ""}
                </p>
                <div
                  className="mt-3 flex w-fit items-center overflow-hidden rounded-xl border"
                  style={{
                    borderColor: colors.border,
                    backgroundColor: colors.shadeBgSecond,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleSeats(extraSeats - 1)}
                    disabled={extraSeats <= 0}
                    className="flex h-10 w-10 items-center justify-center text-base font-medium opacity-75 disabled:opacity-30"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    value={extraSeats}
                    onChange={(e) => handleSeats(Number(e.target.value))}
                    min={0}
                    max={MAX_EXTRA_SEATS}
                    className="h-10 w-14 appearance-none bg-transparent text-center text-sm font-semibold tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleSeats(extraSeats + 1)}
                    disabled={extraSeats >= MAX_EXTRA_SEATS}
                    className="flex h-10 w-10 items-center justify-center text-base font-medium opacity-75 disabled:opacity-30"
                  >
                    +
                  </button>
                </div>
              </div>
            )}
          </div>

          <div
            className="flex flex-col justify-between rounded-2xl border p-5 lg:col-span-5"
            style={{
              borderColor: colors.border,
              backgroundColor: colors.shadeBgSecond,
            }}
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wider opacity-60">
                Summary
              </p>
              <div className="mt-4 space-y-2.5 text-sm tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span className="opacity-75">
                    {selectedPlan.name} ({selectedDuration?.label || "—"})
                  </span>
                  <span className="font-semibold">
                    {formatMoney(
                      selectedDuration?.price || 0,
                      selectedPlan.currency,
                    )}
                  </span>
                </div>
                {seatCost > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="opacity-75">{extraSeats} extra seats</span>
                    <span className="font-semibold">
                      {formatMoney(seatCost, selectedPlan.currency)}
                    </span>
                  </div>
                )}
                <div
                  className="flex items-baseline justify-between border-t pt-3 text-lg font-extrabold"
                  style={{ borderColor: colors.border }}
                >
                  <span>Total</span>
                  <span style={{ color: colors.primary }}>
                    {formatMoney(total, selectedPlan.currency)}
                  </span>
                </div>
              </div>
            </div>

            {!hasPaidPeriod ? (
              <button
                type="button"
                onClick={handleCheckout}
                disabled={submitting || !selectedDuration}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white transition disabled:opacity-50"
                style={{ backgroundColor: colors.primary }}
              >
                {submitting ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <BadgeCheck size={16} />
                )}
                {submitting
                  ? "Redirecting to Paystack…"
                  : `Pay · ${formatMoney(total, selectedPlan.currency)}`}
              </button>
            ) : isCurrentSelection && !pending ? (
              <p className="mt-6 text-center text-xs opacity-60">
                This is your current plan. Use <b>{renewLabel}</b> above to
                renew it.
              </p>
            ) : isPendingSelection ? (
              <p className="mt-6 text-center text-xs opacity-60">
                Already queued for your next payment — cancel it above to pick
                something else.
              </p>
            ) : (
              <button
                type="button"
                onClick={handleQueueSwitch}
                disabled={submitting || !selectedDuration}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white transition disabled:opacity-50"
                style={{ backgroundColor: colors.primary }}
              >
                {submitting ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Sparkles size={16} />
                )}
                {submitting ? "Queuing…" : "Queue switch for next payment"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Custom Plan Card */}
      {customPlan && (
        <div
          className="mt-6 rounded-3xl border p-6"
          style={{
            borderColor: colors.border,
            backgroundColor: colors.shadeBg,
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-base font-bold">{customPlan.name}</p>
              <p className="mt-1 text-xs opacity-70 leading-relaxed">
                {customPlan.description}
              </p>
              {customPlan.features?.length ? (
                <ul className="mt-4 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  {customPlan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check
                        size={14}
                        className="mt-0.5 shrink-0"
                        style={{ color: colors.primary }}
                      />
                      <span className="opacity-80">{feat}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            {customPlan.customContactEmail && (
              <a
                href={`mailto:${customPlan.customContactEmail}?subject=${encodeURIComponent("Custom plan enquiry")}`}
                className="rounded-xl px-4 py-2.5 text-xs font-semibold"
                style={{ backgroundColor: colors.shadeBgSecond }}
              >
                {customPlan.customContactCtaText ||
                  customPlan.ctaText ||
                  "Email Admin"}
              </a>
            )}
          </div>
        </div>
      )}

      {/* ── 4. Billing history ──────────────────────────────────────────────── */}
      <h2 className="mb-3 mt-10 text-base font-bold">Billing history</h2>
      <div
        className="mb-3 flex w-fit gap-1 rounded-full p-1"
        style={{ backgroundColor: colors.shadeBgSecond }}
      >
        {PAYMENT_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setPaymentsTab(t.key)}
            className="rounded-full px-4 py-2 text-sm font-medium transition"
            style={
              paymentsTab === t.key
                ? { backgroundColor: colors.bg, color: colors.text }
                : { color: colors.text, opacity: 0.5 }
            }
          >
            {t.label}
          </button>
        ))}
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
              <th className="px-4 py-3 text-left font-medium">Plan</th>
              <th className="px-4 py-3 text-left font-medium">Amount</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-left font-medium">Date</th>
              <th className="px-4 py-3 text-left font-medium" />
            </tr>
          </thead>
          <tbody>
            {paymentsLoading ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin opacity-50" />
                </td>
              </tr>
            ) : payments?.rows.length ? (
              payments.rows.map((p) => {
                const badge = PAYMENT_STATUS_BADGE[p.status] ?? {
                  bg: "rgba(107,114,128,0.16)",
                  text: "#4b5563",
                };
                return (
                  <tr
                    key={p._id}
                    style={{ borderBottom: `1px solid ${colors.border}` }}
                  >
                    <td className="px-4 py-2.5" style={{ color: colors.text }}>
                      {p.planCode}
                      {p.durationKey && (
                        <span className="opacity-60"> · {p.durationKey}</span>
                      )}
                      {p.isRenewal && (
                        <span
                          className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase"
                          style={{
                            backgroundColor: colors.shadeBgSecond,
                            opacity: 0.7,
                          }}
                        >
                          Renewal
                        </span>
                      )}
                    </td>
                    <td
                      className="px-4 py-2.5 tabular-nums"
                      style={{ color: colors.text }}
                    >
                      {formatMoney(p.amount, p.currency)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium capitalize"
                        style={{ backgroundColor: badge.bg, color: badge.text }}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td
                      className="px-4 py-2.5"
                      style={{ color: colors.text, opacity: 0.6 }}
                    >
                      {formatDate(p.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {(p.status === "pending" || p.status === "failed") && (
                        <button
                          type="button"
                          onClick={() => handleRetry(p._id)}
                          disabled={retryingId === p._id}
                          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                          style={{
                            backgroundColor: colors.shadeBgSecond,
                            color: colors.text,
                          }}
                        >
                          {retryingId === p._id ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <RefreshCcw size={12} />
                          )}
                          {p.status === "pending" ? "Finish payment" : "Retry"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-10 text-center text-sm"
                  style={{ color: colors.text, opacity: 0.45 }}
                >
                  No payments in this category yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {payments && payments.total > PAGE_SIZE && (
        <div className="mt-3 flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={paymentsPage <= 1}
            onClick={() => {
              const next = paymentsPage - 1;
              setPaymentsPage(next);
              loadPayments(next, paymentsTab);
            }}
            className="rounded-lg px-3 py-1.5 font-semibold disabled:opacity-30"
            style={{ backgroundColor: colors.shadeBgSecond }}
          >
            Previous
          </button>
          <span className="opacity-60">
            Page {paymentsPage} of {Math.ceil(payments.total / PAGE_SIZE)}
          </span>
          <button
            type="button"
            disabled={paymentsPage >= Math.ceil(payments.total / PAGE_SIZE)}
            onClick={() => {
              const next = paymentsPage + 1;
              setPaymentsPage(next);
              loadPayments(next, paymentsTab);
            }}
            className="rounded-lg px-3 py-1.5 font-semibold disabled:opacity-30"
            style={{ backgroundColor: colors.shadeBgSecond }}
          >
            Next
          </button>
        </div>
      )}

      <div className="mt-8 flex items-start gap-2 text-xs opacity-50">
        <ShieldAlert size={14} className="mt-0.5 shrink-0" />
        <p>
          Payments are handled by Paystack. We never see or store your card
          details. Paying by card enables automatic renewal on your billing
          date each cycle — cancel it any time above. Bank transfer payments
          can&apos;t be auto-debited, so you&apos;ll get an email reminder to
          pay manually before each cycle is due. Queued plan switches take
          effect — and are charged — the next time you renew, so you never
          lose days you&apos;ve already paid for.
        </p>
      </div>
    </div>
  );
}
