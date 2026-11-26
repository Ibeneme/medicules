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

export async function fetchPublicPricingPlans(): Promise<PublicPricingPlan[]> {
  const res = await axios.get(`${API_CONFIG.BASE_URL}/landlord-public/pricing`, { timeout: API_CONFIG.TIMEOUT_MS });
  return res.data?.data || [];
}
