import axios from "axios";
import { API_CONFIG } from "@/api/config";

/**
 * Fully public (no auth) pricing feed, live-synced with the Landlord's Dynamic Pricing Plan
 * Builder (/landlord/pricing). Consumed by the marketing /pricing page AND the tenant
 * /dashboard/subscription page — both always show whatever the Landlord currently has active.
 */
export interface PublicPricingDuration {
  key: string;
  label: string;
  months: number;
  price: number;
  discountPercent?: number;
}

export interface PublicExtraSeatConfig {
  enabled: boolean;
  includedSeats: number;
  extraSeatPrice: number;
  bundleSeatCount?: number;
  bundleSeatPrice?: number;
}

export interface PublicPricingPlan {
  id: string;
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
  durations: PublicPricingDuration[];
  features: string[];
  meta: Record<string, string | number | boolean>;
  extraSeatConfig?: PublicExtraSeatConfig;
  sortOrder: number;
}

/** Plans come from the API's public catalog (/plans) — the same catalog the in-app subscription page uses. */
export async function fetchPublicPricingPlans(): Promise<PublicPricingPlan[]> {
  const res = await axios.get(`${API_CONFIG.BASE_URL}/plans`, { timeout: API_CONFIG.TIMEOUT_MS });
  const trialDays: number = res.data?.trialDays ?? 14;
  const plans: any[] = res.data?.plans ?? [];
  return plans.map((p, i) => ({
    id: p.tier,
    code: p.tier,
    name: p.name,
    tagline: p.tagline,
    description: p.tagline,
    badge: p.popular ? "Most popular" : undefined,
    ctaText: `Start ${trialDays}-day free trial`,
    trialDurationDays: trialDays,
    currency: "NGN",
    isCustomPricing: false,
    durations: [{ key: "monthly", label: "Monthly", months: 1, price: p.priceNairaMonthly } as PublicPricingDuration],
    features: [...(p.perks ?? p.highlights ?? []), ...(p.comingSoon ?? []).map((c: string) => `${c} (coming soon)`)],
    meta: {},
    sortOrder: i,
  }));
}
