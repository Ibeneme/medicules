import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api, { getErrorMessage } from "../services";

/* Client for /companies/:id/subscription — Naira plans, AI quota, Paystack. */

export type PlanTier = "starter" | "pro" | "enterprise";

export interface PlanDef {
  tier: PlanTier;
  name: string;
  priceNairaMonthly: number;
  aiMonthlyRequests: number;
  aiFeatures: string[] | "all";
  maxBranches: number;
  maxStaff: number;
  highlights: string[];
  tagline?: string;
  perks?: string[];
  comingSoon?: string[];
  popular?: boolean;
}

export interface SubscriptionView {
  tier: PlanTier;
  status: "trialing" | "active" | "past_due" | "cancelled";
  entitled: boolean;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  trialAvailable?: boolean;
  trialDays?: number;
  plan: PlanDef;
  usage: { aiThisMonth: number; aiMonthlyRequests: number };
}

const base = (facilityId: string) => `/companies/${facilityId}/subscription`;

export const fetchPlans = createAsyncThunk<PlanDef[], { facilityId: string }, { rejectValue: string }>(
  "subscription/plans",
  async ({ facilityId }, { rejectWithValue }) => {
    try {
      return (await api.get(`${base(facilityId)}/plans`)).data.plans;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err, "Could not load plans"));
    }
  },
);

export const fetchSubscription = createAsyncThunk<SubscriptionView, { facilityId: string }, { rejectValue: string }>(
  "subscription/current",
  async ({ facilityId }, { rejectWithValue }) => {
    try {
      return (await api.get(base(facilityId))).data;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err, "Could not load your subscription"));
    }
  },
);

export const subscribePlan = createAsyncThunk<
  { free: boolean; tier: PlanTier; authorizationUrl?: string; reference?: string; amount?: number },
  { facilityId: string; tier: PlanTier; email: string },
  { rejectValue: string }
>("subscription/subscribe", async ({ facilityId, tier, email }, { rejectWithValue }) => {
  try {
    return (await api.post(`${base(facilityId)}/subscribe`, { tier, email })).data;
  } catch (err) {
    return rejectWithValue(getErrorMessage(err, "Could not start the subscription"));
  }
});

/** One free trial per facility, on any plan — no card needed. */
export const startTrial = createAsyncThunk<
  { tier: PlanTier; status: string; trialEndsAt: string },
  { facilityId: string; tier: PlanTier },
  { rejectValue: string }
>("subscription/trial", async ({ facilityId, tier }, { rejectWithValue }) => {
  try {
    return (await api.post(`${base(facilityId)}/trial`, { tier })).data;
  } catch (err) {
    return rejectWithValue(getErrorMessage(err, "Could not start the free trial"));
  }
});

export const verifySubscription = createAsyncThunk<{ activated: boolean; tier?: PlanTier }, { facilityId: string; reference: string }, { rejectValue: string }>(
  "subscription/verify",
  async ({ facilityId, reference }, { rejectWithValue }) => {
    try {
      return (await api.post(`${base(facilityId)}/verify`, { reference })).data;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err, "Could not verify the payment"));
    }
  },
);

export const cancelSubscription = createAsyncThunk<{ cancelAtPeriodEnd: boolean }, { facilityId: string }, { rejectValue: string }>(
  "subscription/cancel",
  async ({ facilityId }, { rejectWithValue }) => {
    try {
      return (await api.post(`${base(facilityId)}/cancel`, {})).data;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err, "Could not cancel the subscription"));
    }
  },
);

interface SubscriptionState {
  plans: PlanDef[];
  current: SubscriptionView | null;
  loading: boolean;
  working: boolean;
  error: string | null;
}

const initialState: SubscriptionState = { plans: [], current: null, loading: false, working: false, error: null };

const subscriptionSlice = createSlice({
  name: "subscription",
  initialState,
  reducers: {
    clearSubscriptionError(state) {
      state.error = null;
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchPlans.fulfilled, (s, a) => {
      s.plans = a.payload;
    });
    b.addCase(fetchSubscription.pending, (s) => {
      s.loading = true;
    });
    b.addCase(fetchSubscription.fulfilled, (s, a) => {
      s.loading = false;
      s.current = a.payload;
    });
    b.addCase(fetchSubscription.rejected, (s, a) => {
      s.loading = false;
      s.error = a.payload ?? "Failed to load subscription";
    });
    b.addMatcher(
      (a) => a.type.startsWith("subscription/") && a.type.endsWith("/pending") && !a.type.includes("current") && !a.type.includes("plans"),
      (s) => {
        s.working = true;
        s.error = null;
      },
    );
    b.addMatcher(
      (a) => a.type.startsWith("subscription/") && (a.type.endsWith("/fulfilled") || a.type.endsWith("/rejected")) && !a.type.includes("current") && !a.type.includes("plans"),
      (s) => {
        s.working = false;
      },
    );
  },
});

export const { clearSubscriptionError } = subscriptionSlice.actions;
export default subscriptionSlice.reducer;
