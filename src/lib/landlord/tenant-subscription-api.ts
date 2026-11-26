import api from "@/api/services";
import type { PublicPricingPlan } from "./public-pricing-api";

/** Mirrors the backend's lifecycle status strings (modules/billing/schemas/tenant-subscription.schema.ts). */
export type TenantLifecycleStatus =
  | "suspended"
  | "trialing"
  | "active"
  | "grace_period"
  | "read_only"
  | "locked"
  | "purged";

/** A plan/duration/seat change queued for the next payment — see landlord.service's schema comment. */
export interface PendingPlanSwitch {
  planCode: string;
  planName: string;
  durationKey?: string;
  extraSeats: number;
  queuedAt?: string;
}

export interface TenantSubscriptionSummary {
  planCode: string;
  planName?: string;
  durationKey?: string;
  status: string;
  extraSeats: number;
  currentPeriodEnd?: string;
  expiresAt?: string;
  graceEndsAt?: string;
  readOnlyEndsAt?: string;
  hasEverPaid: boolean;
  /** Recurring billing state. `autoRenew: true` means a saved card will be auto-debited on
   * `currentPeriodEnd`; otherwise the tenant (e.g. a bank-transfer payer) must renew manually. */
  autoRenew: boolean;
  paystackAuthorizationChannel: string | null;
  paystackCardLast4: string | null;
  paystackCardBank: string | null;
  pending: PendingPlanSwitch | null;
}

export interface TenantSubscriptionStatus {
  status: TenantLifecycleStatus;
  subscription: TenantSubscriptionSummary | null;
  plans: PublicPricingPlan[];
}

export interface SubscriptionQuote {
  planCode: string;
  planName: string;
  durationKey: string;
  durationLabel: string;
  months: number;
  currency: string;
  basePrice: number;
  extraSeats: number;
  extraSeatsCost: number;
  total: number;
}

export interface TenantPaymentRow {
  _id: string;
  planCode: string;
  durationKey?: string;
  extraSeats: number;
  isRenewal: boolean;
  amount: number;
  currency: string;
  status: "pending" | "success" | "failed" | "refunded";
  gatewayRef: string;
  periodStart?: string;
  periodEnd?: string;
  createdAt: string;
}

export interface TenantPaymentsPage {
  rows: TenantPaymentRow[];
  total: number;
  page: number;
  limit: number;
}

export async function fetchTenantSubscriptionStatus(): Promise<TenantSubscriptionStatus | null> {
  const res = await api.get("/landlord-public/subscription/status");
  return res.data?.data ?? null;
}

export async function quoteTenantSubscription(params: {
  planCode: string;
  durationKey?: string;
  extraSeats?: number;
}): Promise<SubscriptionQuote> {
  const res = await api.post("/landlord-public/subscription/quote", params);
  return res.data?.data;
}

export async function initializeTenantSubscriptionPayment(params: {
  planCode: string;
  durationKey?: string;
  extraSeats?: number;
}): Promise<{ authorizationUrl: string; reference: string; quote: SubscriptionQuote }> {
  const res = await api.post("/landlord-public/subscription/initialize", params);
  return res.data?.data;
}

export async function verifyTenantSubscriptionPayment(
  reference: string
): Promise<{ status: string; companyId?: string }> {
  const res = await api.get(
    `/landlord-public/subscription/verify/${encodeURIComponent(reference)}`
  );
  return res.data?.data;
}

/** Queues a plan/duration/seat change for the tenant's next payment — no charge happens here. */
export async function queuePlanSwitch(params: {
  planCode: string;
  durationKey?: string;
  extraSeats?: number;
}): Promise<TenantSubscriptionStatus | null> {
  const res = await api.post("/landlord-public/subscription/switch", params);
  return res.data?.data ?? null;
}

/** Cancels a queued plan switch, leaving the current plan/duration/seats untouched. */
export async function cancelPlanSwitch(): Promise<TenantSubscriptionStatus | null> {
  const res = await api.post("/landlord-public/subscription/switch/cancel");
  return res.data?.data ?? null;
}

/** Charges for — and fulfils — the current plan, or the queued plan if one is pending. */
export async function initializeRenewal(): Promise<{
  authorizationUrl: string;
  reference: string;
  quote: SubscriptionQuote;
}> {
  const res = await api.post("/landlord-public/subscription/renew");
  return res.data?.data;
}

export async function fetchTenantPayments(params: {
  status?: "all" | "success" | "pending" | "failed" | "refunded";
  page?: number;
  limit?: number;
}): Promise<TenantPaymentsPage> {
  const res = await api.get("/landlord-public/subscription/payments", { params });
  return res.data?.data;
}

/** Re-attempts a pending/failed payment — issues a fresh Paystack reference for the same plan/duration/seats. */
export async function retryTenantPayment(
  paymentId: string
): Promise<{ authorizationUrl: string; reference: string; quote: SubscriptionQuote }> {
  const res = await api.post(
    `/landlord-public/subscription/payments/${encodeURIComponent(paymentId)}/retry`
  );
  return res.data?.data;
}

/** Turns off recurring auto-renewal (stops future automatic card deductions). The next card
 * payment can turn it back on — this doesn't delete the subscription itself. */
export async function cancelAutoRenew(): Promise<TenantSubscriptionStatus | null> {
  const res = await api.post("/landlord-public/subscription/auto-renew/cancel");
  return res.data?.data ?? null;
}
