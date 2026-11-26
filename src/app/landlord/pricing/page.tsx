"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Trash2,
  GripVertical,
  ChevronUp,
  ChevronDown,
  Pencil,
  Copy,
} from "lucide-react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useTheme } from "@/contexts/theme-context";
import {
  ConfirmModal,
  ToggleSwitch,
  type ConfirmState,
} from "@/components/ui/items";

type Duration = {
  key: string;
  label: string;
  months: number;
  price: number;
  discountPercent?: number;
};
type ExtraSeatConfig = {
  enabled: boolean;
  includedSeats: number;
  extraSeatPrice: number;
  bundleSeatCount?: number;
  bundleSeatPrice?: number;
};
type MetaValue = string | number | boolean;
type Plan = {
  _id: string;
  code: string;
  name: string;
  tagline?: string;
  description?: string;
  badge?: string;
  ctaText: string;
  trialDurationDays: number;
  currency: string;
  isCustomPricing: boolean;
  customContactEmail?: string;
  customContactCtaText?: string;
  /** AI add-on: gates AI features (insights, voice-to-consultation) to subscriptions on this plan,
   * and sets the weekly Medicules Credits allowance granted while `withAi` is on. */
  withAi: boolean;
  aiWeeklyCredits: number;
  durations: Duration[];
  features: string[];
  meta: Record<string, MetaValue>;
  extraSeatConfig?: ExtraSeatConfig;
  isActive: boolean;
  sortOrder: number;
};

const EMPTY_FORM: Omit<Plan, "_id"> = {
  code: "",
  name: "",
  tagline: "",
  description: "",
  badge: "",
  ctaText: "Start 7-Day Free Trial",
  trialDurationDays: 7,
  currency: "NGN",
  isCustomPricing: false,
  customContactEmail: "",
  customContactCtaText: "Email Admin",
  withAi: false,
  aiWeeklyCredits: 1000,
  durations: [{ key: "monthly", label: "Monthly", months: 1, price: 0 }],
  features: [],
  meta: {},
  extraSeatConfig: {
    enabled: false,
    includedSeats: 10,
    extraSeatPrice: 10000,
    bundleSeatCount: 3,
    bundleSeatPrice: 20000,
  },
  isActive: true,
  sortOrder: 0,
};

type Colors = ReturnType<typeof useTheme>["colors"];

function Label({
  colors,
  children,
}: {
  colors: Colors;
  children: React.ReactNode;
}) {
  return (
    <label
      className="mb-1.5 block text-xs font-semibold uppercase tracking-wide"
      style={{ color: colors.text, opacity: 0.5 }}
    >
      {children}
    </label>
  );
}

function Field({ colors, ...props }: any) {
  const { className = "", ...rest } = props;
  return (
    <input
      {...rest}
      className={`w-full rounded-xl px-3.5 py-2.5 text-sm outline-none ${className}`}
      style={{ backgroundColor: colors.shadeBgSecond, color: colors.text }}
    />
  );
}

export default function PricingPlansPage() {
  const { colors } = useTheme();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  function refresh() {
    setLoading(true);
    landlordApi
      .get("/pricing-plans")
      .then((res) => setPlans(res.data.data))
      .finally(() => setLoading(false));
  }
  useEffect(refresh, []);

  function openNew() {
    setForm({ ...EMPTY_FORM, sortOrder: plans.length });
    setEditing("new");
  }
  function openEdit(plan: Plan) {
    setForm({
      ...plan,
      durations: plan.durations?.length ? plan.durations : EMPTY_FORM.durations,
      extraSeatConfig: plan.extraSeatConfig || EMPTY_FORM.extraSeatConfig,
      withAi: plan.withAi ?? false,
      aiWeeklyCredits: plan.aiWeeklyCredits ?? EMPTY_FORM.aiWeeklyCredits,
    });
    setEditing(plan);
  }
  function duplicate(plan: Plan) {
    setForm({
      ...plan,
      code: `${plan.code}-copy`,
      name: `${plan.name} (copy)`,
      sortOrder: plans.length,
    });
    setEditing("new");
  }

  async function save() {
    setSaving(true);
    try {
      if (editing === "new") {
        const res = await landlordApi.post("/pricing-plans", form);
        setPlans((p) => [...p, res.data.data]);
      } else if (editing) {
        const res = await landlordApi.patch(
          `/pricing-plans/${editing._id}`,
          form,
        );
        setPlans((p) =>
          p.map((x) => (x._id === editing._id ? res.data.data : x)),
        );
      }
      setEditing(null);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(plan: Plan) {
    const res = await landlordApi.patch(`/pricing-plans/${plan._id}/toggle`, {
      isActive: !plan.isActive,
    });
    setPlans((p) => p.map((x) => (x._id === plan._id ? res.data.data : x)));
  }

  async function move(plan: Plan, dir: -1 | 1) {
    const sorted = [...plans].sort((a, b) => a.sortOrder - b.sortOrder);
    const idx = sorted.findIndex((p) => p._id === plan._id);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    const a = sorted[idx];
    const b = sorted[swapIdx];
    const order = [
      { id: a._id, sortOrder: b.sortOrder },
      { id: b._id, sortOrder: a.sortOrder },
    ];
    setPlans((p) =>
      p.map((x) =>
        x._id === a._id
          ? { ...x, sortOrder: b.sortOrder }
          : x._id === b._id
            ? { ...x, sortOrder: a.sortOrder }
            : x,
      ),
    );
    await landlordApi.post("/pricing-plans/reorder", { order });
  }

  function askDelete(plan: Plan) {
    setConfirm({
      title: "Delete pricing plan",
      message: `Delete "${plan.name}"? If any tenant is subscribed to it, it will be deactivated instead of deleted.`,
      confirmLabel: "Delete",
      tone: "danger",
      onConfirm: async () => {
        setConfirmBusy(true);
        try {
          await landlordApi.delete(`/pricing-plans/${plan._id}`);
          refresh();
        } finally {
          setConfirmBusy(false);
          setConfirm(null);
        }
      },
    });
  }

  const sorted = [...plans].sort((a, b) => a.sortOrder - b.sortOrder);
  const modalUi = {
    isDark: false,
    page: colors.bg,
    card: colors.shadeBg,
    inner: colors.shadeBgSecond,
    text: colors.text,
    border: "transparent",
  };

  return (
    <div
      className="min-h-screen p-4 md:p-6"
      style={{ backgroundColor: colors.shadeBgSecond }}
    >
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: colors.text }}>
              Pricing Plans
            </h1>
            <p className="text-sm" style={{ color: colors.text, opacity: 0.5 }}>
              Create, edit, reorder and toggle the plans shown on /pricing and
              /subscribe — changes go live immediately.
            </p>
          </div>
          <button
            onClick={openNew}
            className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium"
            style={{
              backgroundColor: colors.primary,
              color: colors.invertedText,
            }}
          >
            <Plus size={14} /> New plan
          </button>
        </div>

        {loading ? (
          <p className="text-sm" style={{ color: colors.text, opacity: 0.5 }}>
            Loading…
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {sorted.map((plan, i) => (
              <div
                key={plan._id}
                className="flex items-center justify-between gap-4 rounded-2xl p-5"
                style={{
                  backgroundColor: colors.bg,
                  border: `1px solid ${colors.border}`,
                }}
              >
                <div className="flex items-center gap-3">
                  <div className="flex flex-col">
                    <button
                      disabled={i === 0}
                      onClick={() => move(plan, -1)}
                      style={{
                        color: colors.text,
                        opacity: i === 0 ? 0.2 : 0.5,
                      }}
                    >
                      <ChevronUp size={14} />
                    </button>
                    <button
                      disabled={i === sorted.length - 1}
                      onClick={() => move(plan, 1)}
                      style={{
                        color: colors.text,
                        opacity: i === sorted.length - 1 ? 0.2 : 0.5,
                      }}
                    >
                      <ChevronDown size={14} />
                    </button>
                  </div>
                  <GripVertical
                    size={16}
                    style={{ color: colors.text, opacity: 0.3 }}
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="font-semibold"
                        style={{ color: colors.text }}
                      >
                        {plan.name}
                      </span>
                      <span
                        className="text-xs"
                        style={{ color: colors.text, opacity: 0.4 }}
                      >
                        ({plan.code})
                      </span>
                      {plan.badge && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                          style={{
                            backgroundColor: `${colors.primary}1f`,
                            color: colors.primary,
                          }}
                        >
                          {plan.badge}
                        </span>
                      )}
                      {!plan.isActive && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                          style={{
                            backgroundColor: "rgba(107,114,128,0.16)",
                            color: "#4b5563",
                          }}
                        >
                          Inactive
                        </span>
                      )}
                      {plan.isCustomPricing && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                          style={{
                            backgroundColor: "rgba(59,130,246,0.14)",
                            color: "#2563eb",
                          }}
                        >
                          Custom quote
                        </span>
                      )}
                      {plan.withAi && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                          style={{
                            backgroundColor: "rgba(147,51,234,0.14)",
                            color: "#9333ea",
                          }}
                        >
                          AI · {plan.aiWeeklyCredits ?? 0}/wk
                        </span>
                      )}
                    </div>
                    <p
                      className="mt-0.5 text-xs"
                      style={{ color: colors.text, opacity: 0.5 }}
                    >
                      {plan.isCustomPricing
                        ? "Priced around the facility"
                        : plan.durations
                            ?.map(
                              (d) =>
                                `${plan.currency} ${d.price.toLocaleString()}/${d.label.toLowerCase()}`,
                            )
                            .join(" · ") || "No durations configured"}
                      {plan.trialDurationDays > 0
                        ? ` · ${plan.trialDurationDays}-day trial`
                        : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <ToggleSwitch
                    checked={plan.isActive}
                    onChange={() => toggleActive(plan)}
                    label={plan.isActive ? "Active" : "Hidden"}
                  />
                  <button
                    onClick={() => duplicate(plan)}
                    className="rounded-xl p-2"
                    style={{
                      backgroundColor: colors.shadeBgSecond,
                      color: colors.text,
                    }}
                  >
                    <Copy size={14} />
                  </button>
                  <button
                    onClick={() => openEdit(plan)}
                    className="rounded-xl p-2"
                    style={{
                      backgroundColor: colors.shadeBgSecond,
                      color: colors.text,
                    }}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => askDelete(plan)}
                    className="rounded-xl p-2"
                    style={{
                      backgroundColor: "rgba(239,68,68,0.12)",
                      color: "#dc2626",
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
            {sorted.length === 0 && (
              <div
                className="rounded-2xl p-8 text-center text-sm"
                style={{
                  backgroundColor: colors.bg,
                  border: `1px solid ${colors.border}`,
                  color: colors.text,
                  opacity: 0.5,
                }}
              >
                No pricing plans yet — create one to populate the public pricing
                page.
              </div>
            )}
          </div>
        )}
      </div>

      {editing !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0"
            style={{ backgroundColor: "rgba(0,0,0,0.55)" }}
            onClick={() => setEditing(null)}
          />
          <div
            className="relative flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl p-6"
            style={{
              backgroundColor: colors.bg,
              border: `1px solid ${colors.border}`,
            }}
          >
            <h3
              className="mb-5 text-base font-semibold"
              style={{ color: colors.text }}
            >
              {editing === "new"
                ? "New pricing plan"
                : `Edit ${(editing as Plan)?.name || ""}`}
            </h3>

            <div className="max-h-[65vh] space-y-5 overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label colors={colors}>Code</Label>
                  <Field
                    colors={colors}
                    value={form.code}
                    onChange={(e: any) =>
                      setForm((f) => ({ ...f, code: e.target.value }))
                    }
                    placeholder="core"
                  />
                </div>
                <div>
                  <Label colors={colors}>Name</Label>
                  <Field
                    colors={colors}
                    value={form.name}
                    onChange={(e: any) =>
                      setForm((f) => ({ ...f, name: e.target.value }))
                    }
                    placeholder="Medicules Core"
                  />
                </div>
                <div>
                  <Label colors={colors}>Tagline</Label>
                  <Field
                    colors={colors}
                    value={form.tagline}
                    onChange={(e: any) =>
                      setForm((f) => ({ ...f, tagline: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <Label colors={colors}>Badge</Label>
                  <Field
                    colors={colors}
                    value={form.badge}
                    onChange={(e: any) =>
                      setForm((f) => ({ ...f, badge: e.target.value }))
                    }
                    placeholder="Includes AI Analysis"
                  />
                </div>
                <div className="col-span-2">
                  <Label colors={colors}>Description</Label>
                  <textarea
                    value={form.description}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, description: e.target.value }))
                    }
                    rows={2}
                    className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
                    style={{
                      backgroundColor: colors.shadeBgSecond,
                      color: colors.text,
                    }}
                  />
                </div>
                <div>
                  <Label colors={colors}>CTA button text</Label>
                  <Field
                    colors={colors}
                    value={form.ctaText}
                    onChange={(e: any) =>
                      setForm((f) => ({ ...f, ctaText: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <Label colors={colors}>Trial duration (days, 0 = none)</Label>
                  <Field
                    colors={colors}
                    type="number"
                    min={0}
                    value={form.trialDurationDays}
                    onChange={(e: any) =>
                      setForm((f) => ({
                        ...f,
                        trialDurationDays: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div>
                  <Label colors={colors}>Currency</Label>
                  <Field
                    colors={colors}
                    value={form.currency}
                    onChange={(e: any) =>
                      setForm((f) => ({
                        ...f,
                        currency: e.target.value.toUpperCase(),
                      }))
                    }
                    maxLength={3}
                  />
                </div>
                <div className="flex items-end">
                  <ToggleSwitch
                    checked={form.isActive}
                    onChange={(v: boolean) =>
                      setForm((f) => ({ ...f, isActive: v }))
                    }
                    label="Active (shown on /pricing)"
                  />
                </div>
              </div>

              <div
                className="rounded-xl p-3"
                style={{ border: `1px solid ${colors.border}` }}
              >
                <ToggleSwitch
                  checked={form.isCustomPricing}
                  onChange={(v: boolean) =>
                    setForm((f) => ({ ...f, isCustomPricing: v }))
                  }
                  label="Custom pricing mode (hide numeric price — quote-based)"
                />
                {form.isCustomPricing && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <Label colors={colors}>Contact email</Label>
                      <Field
                        colors={colors}
                        value={form.customContactEmail}
                        onChange={(e: any) =>
                          setForm((f) => ({
                            ...f,
                            customContactEmail: e.target.value,
                          }))
                        }
                        placeholder="admin@medicules.com"
                      />
                    </div>
                    <div>
                      <Label colors={colors}>Contact CTA text</Label>
                      <Field
                        colors={colors}
                        value={form.customContactCtaText}
                        onChange={(e: any) =>
                          setForm((f) => ({
                            ...f,
                            customContactCtaText: e.target.value,
                          }))
                        }
                        placeholder="Email Admin"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div
                className="rounded-xl p-3"
                style={{ border: `1px solid ${colors.border}` }}
              >
                <ToggleSwitch
                  checked={form.withAi}
                  onChange={(v: boolean) =>
                    setForm((f) => ({ ...f, withAi: v }))
                  }
                  label="AI enabled (voice-to-consultation, AI assist & AI insights)"
                />
                {form.withAi && (
                  <div className="mt-3">
                    <Label colors={colors}>Weekly Medicules AI Credits (resets every week)</Label>
                    <Field
                      colors={colors}
                      type="number"
                      min={0}
                      value={form.aiWeeklyCredits}
                      onChange={(e: any) =>
                        setForm((f) => ({
                          ...f,
                          aiWeeklyCredits: Number(e.target.value),
                        }))
                      }
                    />
                  </div>
                )}
              </div>

              {!form.isCustomPricing && (
                <div
                  className="rounded-xl p-3"
                  style={{ border: `1px solid ${colors.border}` }}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <Label colors={colors}>Billing durations</Label>
                    <button
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          durations: [
                            ...f.durations,
                            {
                              key: `d${f.durations.length}`,
                              label: "New duration",
                              months: 1,
                              price: 0,
                            },
                          ],
                        }))
                      }
                      className="rounded-lg p-1.5"
                      style={{
                        backgroundColor: colors.shadeBgSecond,
                        color: colors.text,
                      }}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                  <div className="space-y-2">
                    {form.durations.map((d, i) => (
                      <div
                        key={i}
                        className="grid grid-cols-12 items-center gap-2"
                      >
                        <Field
                          colors={colors}
                          className="col-span-2"
                          placeholder="key"
                          value={d.key}
                          onChange={(e: any) =>
                            setForm((f) => ({
                              ...f,
                              durations: f.durations.map((x, j) =>
                                j === i ? { ...x, key: e.target.value } : x,
                              ),
                            }))
                          }
                        />
                        <Field
                          colors={colors}
                          className="col-span-3"
                          placeholder="Label"
                          value={d.label}
                          onChange={(e: any) =>
                            setForm((f) => ({
                              ...f,
                              durations: f.durations.map((x, j) =>
                                j === i ? { ...x, label: e.target.value } : x,
                              ),
                            }))
                          }
                        />
                        <Field
                          colors={colors}
                          className="col-span-2"
                          type="number"
                          placeholder="Months"
                          value={d.months}
                          onChange={(e: any) =>
                            setForm((f) => ({
                              ...f,
                              durations: f.durations.map((x, j) =>
                                j === i
                                  ? { ...x, months: Number(e.target.value) }
                                  : x,
                              ),
                            }))
                          }
                        />
                        <Field
                          colors={colors}
                          className="col-span-2"
                          type="number"
                          placeholder="Price"
                          value={d.price}
                          onChange={(e: any) =>
                            setForm((f) => ({
                              ...f,
                              durations: f.durations.map((x, j) =>
                                j === i
                                  ? { ...x, price: Number(e.target.value) }
                                  : x,
                              ),
                            }))
                          }
                        />
                        <Field
                          colors={colors}
                          className="col-span-2"
                          type="number"
                          placeholder="Discount %"
                          value={d.discountPercent ?? ""}
                          onChange={(e: any) =>
                            setForm((f) => ({
                              ...f,
                              durations: f.durations.map((x, j) =>
                                j === i
                                  ? {
                                      ...x,
                                      discountPercent: e.target.value
                                        ? Number(e.target.value)
                                        : undefined,
                                    }
                                  : x,
                              ),
                            }))
                          }
                        />
                        <button
                          className="col-span-1"
                          style={{ color: "#dc2626" }}
                          onClick={() =>
                            setForm((f) => ({
                              ...f,
                              durations: f.durations.filter((_, j) => j !== i),
                            }))
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div
                className="rounded-xl p-3"
                style={{ border: `1px solid ${colors.border}` }}
              >
                <div className="mb-2 flex items-center justify-between">
                  <Label colors={colors}>Feature list</Label>
                  <button
                    onClick={() =>
                      setForm((f) => ({ ...f, features: [...f.features, ""] }))
                    }
                    className="rounded-lg p-1.5"
                    style={{
                      backgroundColor: colors.shadeBgSecond,
                      color: colors.text,
                    }}
                  >
                    <Plus size={12} />
                  </button>
                </div>
                <div className="space-y-2">
                  {form.features.map((feat, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Field
                        colors={colors}
                        value={feat}
                        onChange={(e: any) =>
                          setForm((f) => ({
                            ...f,
                            features: f.features.map((x, j) =>
                              j === i ? e.target.value : x,
                            ),
                          }))
                        }
                      />
                      <button
                        style={{ color: "#dc2626" }}
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            features: f.features.filter((_, j) => j !== i),
                          }))
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div
                className="rounded-xl p-3"
                style={{ border: `1px solid ${colors.border}` }}
              >
                <ToggleSwitch
                  checked={!!form.extraSeatConfig?.enabled}
                  onChange={(v: boolean) =>
                    setForm((f) => ({
                      ...f,
                      extraSeatConfig: {
                        ...(f.extraSeatConfig || EMPTY_FORM.extraSeatConfig!),
                        enabled: v,
                      },
                    }))
                  }
                  label="Extra seat calculator"
                />
                {form.extraSeatConfig?.enabled && (
                  <div className="mt-3 grid grid-cols-4 gap-3">
                    <div>
                      <Label colors={colors}>Included seats</Label>
                      <Field
                        colors={colors}
                        type="number"
                        value={form.extraSeatConfig.includedSeats}
                        onChange={(e: any) =>
                          setForm((f) => ({
                            ...f,
                            extraSeatConfig: {
                              ...f.extraSeatConfig!,
                              includedSeats: Number(e.target.value),
                            },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <Label colors={colors}>Per-seat price</Label>
                      <Field
                        colors={colors}
                        type="number"
                        value={form.extraSeatConfig.extraSeatPrice}
                        onChange={(e: any) =>
                          setForm((f) => ({
                            ...f,
                            extraSeatConfig: {
                              ...f.extraSeatConfig!,
                              extraSeatPrice: Number(e.target.value),
                            },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <Label colors={colors}>Bundle size</Label>
                      <Field
                        colors={colors}
                        type="number"
                        value={form.extraSeatConfig.bundleSeatCount ?? ""}
                        onChange={(e: any) =>
                          setForm((f) => ({
                            ...f,
                            extraSeatConfig: {
                              ...f.extraSeatConfig!,
                              bundleSeatCount: e.target.value
                                ? Number(e.target.value)
                                : undefined,
                            },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <Label colors={colors}>Bundle price</Label>
                      <Field
                        colors={colors}
                        type="number"
                        value={form.extraSeatConfig.bundleSeatPrice ?? ""}
                        onChange={(e: any) =>
                          setForm((f) => ({
                            ...f,
                            extraSeatConfig: {
                              ...f.extraSeatConfig!,
                              bundleSeatPrice: e.target.value
                                ? Number(e.target.value)
                                : undefined,
                            },
                          }))
                        }
                      />
                    </div>
                  </div>
                )}
              </div>

              <div
                className="rounded-xl p-3"
                style={{ border: `1px solid ${colors.border}` }}
              >
                <div className="mb-2 flex items-center justify-between">
                  <Label colors={colors}>Custom metadata</Label>
                  <button
                    onClick={() =>
                      setForm((f) => ({ ...f, meta: { ...f.meta, "": "" } }))
                    }
                    className="rounded-lg p-1.5"
                    style={{
                      backgroundColor: colors.shadeBgSecond,
                      color: colors.text,
                    }}
                  >
                    <Plus size={12} />
                  </button>
                </div>
                <div className="space-y-2">
                  {Object.entries(form.meta).map(([k, v], i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Field
                        colors={colors}
                        className="flex-1"
                        placeholder="key (e.g. ai_enabled)"
                        value={k}
                        onChange={(e: any) => {
                          const entries = Object.entries(form.meta);
                          entries[i] = [e.target.value, v];
                          setForm((f) => ({
                            ...f,
                            meta: Object.fromEntries(entries),
                          }));
                        }}
                      />
                      <Field
                        colors={colors}
                        className="flex-1"
                        placeholder="value"
                        value={String(v)}
                        onChange={(e: any) => {
                          const entries = Object.entries(form.meta);
                          entries[i] = [k, e.target.value];
                          setForm((f) => ({
                            ...f,
                            meta: Object.fromEntries(entries),
                          }));
                        }}
                      />
                      <button
                        style={{ color: "#dc2626" }}
                        onClick={() => {
                          const entries = Object.entries(form.meta).filter(
                            (_, j) => j !== i,
                          );
                          setForm((f) => ({
                            ...f,
                            meta: Object.fromEntries(entries),
                          }));
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setEditing(null)}
                className="rounded-xl px-4 py-2.5 text-sm font-medium"
                style={{
                  backgroundColor: colors.shadeBgSecond,
                  color: colors.text,
                }}
              >
                Cancel
              </button>
              <button
                disabled={saving || !form.code || !form.name}
                onClick={save}
                className="rounded-xl px-4 py-2.5 text-sm font-medium disabled:opacity-50"
                style={{
                  backgroundColor: colors.primary,
                  color: colors.invertedText,
                }}
              >
                {saving ? "Saving…" : "Save plan"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        ui={modalUi}
        state={confirm}
        busy={confirmBusy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => confirm && void confirm.onConfirm()}
      />
    </div>
  );
}
