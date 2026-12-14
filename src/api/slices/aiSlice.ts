import { createAction, createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api, { getErrorMessage, parseAiQuotaError, type AiQuotaCode, type ApiSuccess } from "../services";

/** Raised (as a side action) by any AI thunk that the server rejects for plan/quota reasons. */
export const aiQuotaHit = createAction<{ code: AiQuotaCode; message: string }>("ai/quotaHit");
export const clearAiQuota = createAction("ai/clearQuota");

/* -------------------------------------------------------------------------- */
/*  Types — mirror api/src/modules/ai (service responses + route bodies)      */
/* -------------------------------------------------------------------------- */

export type AiFeature = "diagnosis_helper" | "record_summary" | "risk_scoring" | "medication_safety" | "voice_consultation";

export interface AiCreditBalance {
  withAi: boolean;
  weeklyBalance: number;
  weeklyAllowance: number;
  purchasedBalance: number;
  totalBalance: number;
  nextWeeklyResetAt: string;
  creditUsdValue: number;
  topupMarkupMultiplier: number;
}

export interface AiStatus {
  enabled: boolean;
  aiProviderConfigured: boolean;
  model: string | null;
  yourAccess: Record<AiFeature, boolean>;
  credits: AiCreditBalance | null;
  notes: string[];
}

export interface AiWorkspaceSettings {
  enabled: boolean;
  voiceConsultationEnabled: boolean;
}

export interface AiCreditBundle {
  credits: number;
  amount: number;
  currency: string;
  underlyingUsdCost: number;
}

export interface AiCreditTransaction {
  _id: string;
  type: "weekly_grant" | "usage" | "topup_purchase" | "adjustment";
  credits: number;
  usdCost?: number;
  feature?: string;
  description?: string;
  weeklyBalanceAfter: number;
  purchasedBalanceAfter: number;
  createdAt: string;
}

export interface AiVitals {
  temperatureC?: number;
  pulse?: number;
  bpSystolic?: number;
  bpDiastolic?: number;
  respiratoryRate?: number;
  spo2?: number;
  weightKg?: number;
  heightCm?: number;
  bmi?: number;
  bloodGlucose?: number;
}

export type RiskLevel = "low" | "moderate" | "high" | "critical";
export type News2Band = "low" | "low_medium" | "medium" | "high";
export type MedSeverity = "contraindicated" | "major" | "moderate" | "minor" | "caution";

export interface News2Result {
  applicable: boolean;
  note?: string;
  score: number;
  band: News2Band;
  parameters: Array<{ name: string; value: number; score: number }>;
  missing: string[];
  incomplete: boolean;
  assumptions: string[];
  response: string;
}

export interface QSofaResult {
  score: number;
  knownCriteria: number;
  positive: boolean;
  indeterminate: boolean;
  criteria: Array<{ name: string; met: boolean | null }>;
  note: string;
}

/** Common shape of the optional LLM layer on summary / risk / medication results. */
export interface AiLayer {
  available: boolean;
  used: boolean;
  error?: string;
  note?: string;
  limitations?: string[];
}

/* ---- request bodies ---- */
export type DiagnosisPayload = {
  patientId?: string;
  symptoms: string;
  duration?: string;
  ageYears?: number;
  sex?: "male" | "female" | "other";
  pregnant?: boolean;
  vitals?: AiVitals;
  examFindings?: string;
  investigations?: string;
  maxDifferentials?: number;
};
export type SummaryPayload = {
  patientId: string;
  focus?: "general" | "handover" | "referral" | "discharge";
  includeAi?: boolean;
};
export type RiskPayload = { patientId: string; vitals?: AiVitals; includeAi?: boolean };
export type MedicationPayload = {
  patientId?: string;
  medications?: Array<{ name: string; dose?: string; frequency?: string; route?: string }>;
  includeRecentPrescriptions?: boolean;
  allergies?: string[];
  includeAi?: boolean;
};

/* ---- results ---- */
export interface DiagnosisResult {
  summary: string;
  differentials: Array<{
    condition: string;
    likelihood: "high" | "moderate" | "low";
    rationale: string;
    supportingFindings: string[];
    againstFindings: string[];
    icdSearchTerm?: string;
    icdSuggestions: Array<{ code: string; title: string }>;
  }>;
  redFlags: string[];
  recommendedTests: Array<{ test: string; reason: string; urgency: "stat" | "urgent" | "routine" }>;
  immediateActions: string[];
  questionsToAsk: string[];
  limitations: string[];
  earlyWarning: { news2: News2Result; qsofa: QSofaResult } | null;
  patientContextUsed: boolean;
  icdNote?: string;
  disclaimer: string;
}

export interface SummaryResult {
  summary: {
    patient: { ageYears: number | null; sex?: string; bloodGroup?: string; status?: string };
    allergies: Array<{ substance: string; severity?: string; reaction?: string }>;
    activeDiagnoses: Array<{ title: string; icd11Code?: string; icd10Code?: string; status: string; certainty: string; type: string; since?: string }>;
    latestVitals: (AiVitals & { recordedAt?: string }) | null;
    currentAdmission: { admittedAt?: string; reason?: string; admittingDiagnosis?: string } | null;
    recentMedications: Array<{ name: string; dosage?: string; frequency?: string; route?: string; prescribedAt?: string }>;
    recentLabs: Array<{ test: string; value?: string; unit?: string; referenceRange?: string; abnormal?: boolean; at?: string }>;
    recentConsultations: Array<{ date?: string; complaint?: string; diagnosis?: string; icdCode?: string }>;
    dataCoverage: { vitalsReadings: number; diagnoses: number; consultations: number; labResults: number; medications: number };
  };
  ai: AiLayer & {
    focus?: string;
    headline?: string;
    narrative?: string;
    keyProblems?: string[];
    currentTreatment?: string[];
    outstanding?: string[];
    watchPoints?: string[];
  };
  disclaimer: string;
}

export interface RiskResult {
  scores: {
    overall: {
      level: RiskLevel;
      acuteLevel: RiskLevel;
      backgroundLevel: RiskLevel;
      backgroundPoints: number;
      drivers: Array<{ domain: string; label: string; points: number }>;
      method: string;
    };
    news2: News2Result | null;
    qsofa: QSofaResult;
    cardiometabolic: { bmi: number | null; bmiCategory: string | null; flags: string[] };
    background: { ageYears: number | null; activeConditions: number; recentMedications: number; abnormalLabsLast30Days: number };
    assumptions: string[];
    warnings: string[];
    vitalsUsed: (AiVitals & { source: string }) | null;
  };
  ai: AiLayer & {
    narrative?: string;
    suggestedActions?: Array<{ action: string; priority: "immediate" | "soon" | "routine"; rationale: string }>;
    monitoring?: string[];
  };
  disclaimer: string;
}

export interface MedicationFinding {
  type: "allergy" | "interaction" | "duplicate_therapy";
  severity: MedSeverity;
  drugs: string[];
  message: string;
  recommendation?: string;
  source: "rules" | "ai";
  origin?: "proposed" | "existing";
}

export interface MedicationResult {
  status: "stop" | "review" | "caution" | "no_issues_found";
  findings: MedicationFinding[];
  checked: Array<{ input: string; generic: string | null; classes: string[]; origin: "proposed" | "existing" }>;
  unrecognised: string[];
  unrecognisedNote?: string;
  allergiesChecked: number;
  patientContextUsed: boolean;
  ai: AiLayer;
  disclaimer: string;
}

export interface VoiceConsultationResult {
  transcript: string;
  durationSeconds: number;
  fields: {
    title: string;
    complaint: string;
    diagnosis?: string;
    icdSearchTerm?: string;
    icdSuggestions: Array<{ code: string; title: string }>;
    notes?: string;
    vitals?: AiVitals;
    recommendedTests: Array<{ name: string; reason?: string }>;
    recommendedDrugs: Array<{ name: string; dosage?: string; frequency?: string; instructions?: string }>;
    confidence: "high" | "medium" | "low";
    limitations: string[];
  };
  disclaimer: string;
}

/* -------------------------------------------------------------------------- */
/*  State                                                                     */
/* -------------------------------------------------------------------------- */

export interface AiRun<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

const idle = <T>(): AiRun<T> => ({ data: null, loading: false, error: null });

export interface AiState {
  status: AiStatus | null;
  statusLoading: boolean;
  diagnostics: AiRun<DiagnosisResult>;
  summary: AiRun<SummaryResult>;
  risk: AiRun<RiskResult>;
  interactions: AiRun<MedicationResult>;
  voice: AiRun<VoiceConsultationResult>;
  settings: AiWorkspaceSettings | null;
  settingsLoading: boolean;
  credits: AiCreditBalance | null;
  creditsLoading: boolean;
  bundles: AiCreditBundle[];
  transactions: AiCreditTransaction[];
  /** Set when the server rejects an AI call for plan/quota reasons; drives the inline upgrade prompt. */
  quota: { code: AiQuotaCode; message: string } | null;
}

const initialState: AiState = {
  status: null,
  statusLoading: false,
  diagnostics: idle(),
  summary: idle(),
  risk: idle(),
  interactions: idle(),
  voice: idle(),
  settings: null,
  settingsLoading: false,
  credits: null,
  creditsLoading: false,
  bundles: [],
  transactions: [],
  quota: null,
};

/* -------------------------------------------------------------------------- */
/*  Thunks                                                                    */
/* -------------------------------------------------------------------------- */

const base = (facilityId: string) => `/companies/${facilityId}/ai`;

function mk<A, T>(type: string, fallback: string, fn: (arg: A) => Promise<ApiSuccess<T>>) {
  return createAsyncThunk<ApiSuccess<T>, A, { rejectValue: string }>(`ai/${type}`, async (arg, { rejectWithValue, dispatch }) => {
    try {
      return await fn(arg);
    } catch (err) {
      // Surface plan/quota rejections (402/403/429) as a shared inline upgrade prompt,
      // while still rejecting with the one-line message for per-screen error text.
      const quota = parseAiQuotaError(err);
      if (quota) dispatch(aiQuotaHit(quota));
      return rejectWithValue(getErrorMessage(err, fallback));
    }
  });
}

export const fetchAiStatus = mk<{ facilityId: string }, AiStatus>("fetchStatus", "Failed to load AI status", async ({ facilityId }) =>
  (await api.get(`${base(facilityId)}/status`)).data);

export const runAiDiagnosis = mk<{ facilityId: string; payload: DiagnosisPayload }, DiagnosisResult>(
  "diagnosis",
  "The diagnosis helper could not complete",
  async ({ facilityId, payload }) => (await api.post(`${base(facilityId)}/diagnostics`, payload, { timeout: 90_000 })).data,
);

export const runAiSummary = mk<{ facilityId: string; payload: SummaryPayload }, SummaryResult>(
  "summary",
  "Could not build the record summary",
  async ({ facilityId, payload }) => (await api.post(`${base(facilityId)}/summary`, payload, { timeout: 90_000 })).data,
);

export const runAiRiskScoring = mk<{ facilityId: string; payload: RiskPayload }, RiskResult>(
  "risk",
  "Could not calculate the risk scores",
  async ({ facilityId, payload }) => (await api.post(`${base(facilityId)}/risk-scoring`, payload, { timeout: 90_000 })).data,
);

export const runAiMedicationCheck = mk<{ facilityId: string; payload: MedicationPayload }, MedicationResult>(
  "interactions",
  "Could not run the medication safety check",
  async ({ facilityId, payload }) => (await api.post(`${base(facilityId)}/interactions`, payload, { timeout: 90_000 })).data,
);

export const runVoiceConsultation = mk<
  { facilityId: string; patientId?: string; audio: Blob; filename: string },
  VoiceConsultationResult
>("voiceConsultation", "Could not transcribe or process this recording", async ({ facilityId, patientId, audio, filename }) => {
  const form = new FormData();
  form.append("audio", audio, filename);
  const qs = patientId ? `?patientId=${encodeURIComponent(patientId)}` : "";
  return (
    await api.post(`${base(facilityId)}/voice-consultation${qs}`, form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 120_000,
    })
  ).data;
});

/* ── Workspace AI toggle ── */
export const fetchAiSettings = mk<{ facilityId: string }, AiWorkspaceSettings>(
  "fetchSettings",
  "Could not load AI settings",
  async ({ facilityId }) => (await api.get(`${base(facilityId)}/settings`)).data,
);

export const updateAiSettings = mk<{ facilityId: string; payload: Partial<AiWorkspaceSettings> }, AiWorkspaceSettings>(
  "updateSettings",
  "Could not update AI settings",
  async ({ facilityId, payload }) => (await api.patch(`${base(facilityId)}/settings`, payload)).data,
);

/* ── Medicules AI Credits ── */
const creditsBase = (facilityId: string) => `/companies/${facilityId}/ai-credits`;

export const fetchAiCreditBalance = mk<{ facilityId: string }, AiCreditBalance>(
  "fetchCreditBalance",
  "Could not load AI credit balance",
  async ({ facilityId }) => (await api.get(`${creditsBase(facilityId)}/balance`)).data,
);

export const fetchAiCreditBundles = mk<{ facilityId: string }, AiCreditBundle[]>(
  "fetchCreditBundles",
  "Could not load credit top-up options",
  async ({ facilityId }) => (await api.get(`${creditsBase(facilityId)}/topup/bundles`)).data,
);

export const fetchAiCreditTransactions = mk<{ facilityId: string }, AiCreditTransaction[]>(
  "fetchCreditTransactions",
  "Could not load AI credit history",
  async ({ facilityId }) => (await api.get(`${creditsBase(facilityId)}/transactions`)).data,
);

export const initializeAiCreditTopup = mk<
  { facilityId: string; credits: number },
  { authorizationUrl: string; reference: string; credits: number; amount: number }
>("initializeCreditTopup", "Could not start the top-up payment", async ({ facilityId, credits }) =>
  (await api.post(`${creditsBase(facilityId)}/topup/initialize`, { credits })).data);

export const verifyAiCreditTopup = mk<{ facilityId: string; reference: string }, { status: string }>(
  "verifyCreditTopup",
  "Could not verify the top-up payment",
  async ({ facilityId, reference }) => (await api.get(`${creditsBase(facilityId)}/topup/verify/${encodeURIComponent(reference)}`)).data,
);

/* -------------------------------------------------------------------------- */
/*  Slice                                                                     */
/* -------------------------------------------------------------------------- */

type RunKey = "diagnostics" | "summary" | "risk" | "interactions" | "voice";

const aiSlice = createSlice({
  name: "ai",
  initialState,
  reducers: {
    clearAiResult(s, a: { payload: RunKey }) {
      s[a.payload] = idle() as never;
    },
    clearAllAiResults(s) {
      s.diagnostics = idle();
      s.summary = idle();
      s.risk = idle();
      s.interactions = idle();
      s.voice = idle();
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchAiStatus.pending, (s) => void (s.statusLoading = true))
      .addCase(fetchAiStatus.fulfilled, (s, a) => {
        s.statusLoading = false;
        s.status = a.payload.data;
      })
      .addCase(fetchAiStatus.rejected, (s) => void (s.statusLoading = false));

    const wire = <T,>(thunk: any, key: RunKey) => {
      b.addCase(thunk.pending, (s: AiState) => {
        s.quota = null; // clear any prior upgrade prompt when a new run starts
        s[key] = { data: null, loading: true, error: null } as never;
      })
        .addCase(thunk.fulfilled, (s: AiState, a: { payload: ApiSuccess<T> }) => {
          s[key] = { data: a.payload.data, loading: false, error: null } as never;
        })
        .addCase(thunk.rejected, (s: AiState, a: { payload?: string }) => {
          s[key] = { data: null, loading: false, error: a.payload || "Request failed" } as never;
        });
    };
    b.addCase(aiQuotaHit, (s, a) => void (s.quota = a.payload));
    b.addCase(clearAiQuota, (s) => void (s.quota = null));

    wire<DiagnosisResult>(runAiDiagnosis, "diagnostics");
    wire<SummaryResult>(runAiSummary, "summary");
    wire<RiskResult>(runAiRiskScoring, "risk");
    wire<MedicationResult>(runAiMedicationCheck, "interactions");
    wire<VoiceConsultationResult>(runVoiceConsultation, "voice");

    b.addCase(fetchAiSettings.pending, (s) => void (s.settingsLoading = true))
      .addCase(fetchAiSettings.fulfilled, (s, a) => {
        s.settingsLoading = false;
        s.settings = a.payload.data;
      })
      .addCase(fetchAiSettings.rejected, (s) => void (s.settingsLoading = false));

    b.addCase(updateAiSettings.fulfilled, (s, a) => {
      s.settings = a.payload.data;
    });

    b.addCase(fetchAiCreditBalance.pending, (s) => void (s.creditsLoading = true))
      .addCase(fetchAiCreditBalance.fulfilled, (s, a) => {
        s.creditsLoading = false;
        s.credits = a.payload.data;
      })
      .addCase(fetchAiCreditBalance.rejected, (s) => void (s.creditsLoading = false));

    b.addCase(fetchAiCreditBundles.fulfilled, (s, a) => {
      s.bundles = a.payload.data;
    });

    b.addCase(fetchAiCreditTransactions.fulfilled, (s, a) => {
      s.transactions = a.payload.data;
    });
  },
});

export const { clearAiResult, clearAllAiResults } = aiSlice.actions;
export default aiSlice.reducer;
