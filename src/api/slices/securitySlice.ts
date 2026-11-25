import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api, { getErrorMessage, type ApiSuccess } from "../services";

/* -------------------------------------------------------------------------- */
/*  Pay Point security: OTP-gated gateway-key setup, module PIN/password     */
/*  security, and login/module-access audit logs.                            */
/*  Server contract: /companies/:companyId/security (modules/security)       */
/* -------------------------------------------------------------------------- */

export interface ModulePinSettings {
  enabled: boolean;
  setupMode: "admin" | "self";
}

export interface PaypointGrant {
  token: string;
  expiresAt: string; // ISO
}

export interface AccessAttemptLogRow {
  _id: string;
  kind: "login" | "module-access";
  companyId?: string;
  userId?: string;
  email?: string;
  module?: string;
  success: boolean;
  reason?: string;
  ip?: string;
  userAgent?: string;
  createdAt: string;
}

export interface SecurityPaged<T> {
  rows: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

const base = (facilityId: string) => `/companies/${facilityId}/security`;

/** The 3h grant is kept in sessionStorage (per facility) so a page refresh doesn't force a fresh OTP. */
const grantKey = (facilityId: string) => `paypoint_grant:${facilityId}`;
export function readStoredPaypointGrant(facilityId: string): PaypointGrant | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(grantKey(facilityId));
    if (!raw) return null;
    const grant = JSON.parse(raw) as PaypointGrant;
    if (new Date(grant.expiresAt).getTime() <= Date.now()) {
      window.sessionStorage.removeItem(grantKey(facilityId));
      return null;
    }
    return grant;
  } catch {
    return null;
  }
}
function storePaypointGrant(facilityId: string, grant: PaypointGrant) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(grantKey(facilityId), JSON.stringify(grant));
  } catch {
    /* storage unavailable: the grant still lives in Redux state for this tab */
  }
}
export function clearStoredPaypointGrant(facilityId: string) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(grantKey(facilityId));
  } catch {
    /* ignore */
  }
}

function mk<A, T>(type: string, fallback: string, fn: (arg: A) => Promise<ApiSuccess<T>>) {
  return createAsyncThunk<ApiSuccess<T>, A, { rejectValue: string }>(`security/${type}`, async (arg, { rejectWithValue }) => {
    try {
      return await fn(arg);
    } catch (err) {
      return rejectWithValue(getErrorMessage(err, fallback));
    }
  });
}

type F = { facilityId: string };

/* ───────────────────────── Pay Point OTP + 3h grant ───────────────────────── */

export const requestPaypointOtp = mk<F, { sent: boolean }>("requestPaypointOtp", "Could not send the Pay Point OTP",
  async ({ facilityId }) => (await api.post(`${base(facilityId)}/paypoint/otp/request`)).data);

export const confirmPaypointOtp = createAsyncThunk<ApiSuccess<PaypointGrant>, F & { code: string }, { rejectValue: string }>(
  "security/confirmPaypointOtp",
  async ({ facilityId, code }, { rejectWithValue }) => {
    try {
      const res = (await api.post(`${base(facilityId)}/paypoint/otp/confirm`, { code })).data as ApiSuccess<PaypointGrant>;
      storePaypointGrant(facilityId, res.data);
      return res;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err, "Invalid or expired code"));
    }
  },
);

/* ───────────────────────── module PIN/password: master toggle ───────────────────────── */

export const fetchModulePinSettings = mk<F, ModulePinSettings>("fetchModulePinSettings", "Failed to load module PIN settings",
  async ({ facilityId }) => (await api.get(`${base(facilityId)}/module-pin/settings`)).data);

export const saveModulePinSettings = mk<F & Partial<ModulePinSettings>, ModulePinSettings>(
  "saveModulePinSettings", "Could not save module PIN settings",
  async ({ facilityId, ...patch }) => (await api.put(`${base(facilityId)}/module-pin/settings`, patch)).data);

export const fetchProtectableModules = mk<F, { modules: string[] }>("fetchProtectableModules", "Failed to load module list",
  async ({ facilityId }) => (await api.get(`${base(facilityId)}/module-pin/modules`)).data);

/* ───────────────────────── module PIN/password: admin set / bulk / reset ───────────────────────── */

export const adminSetModulePin = mk<F & { userId: string; module: string; pin?: string; password?: string }, { ok: boolean }>(
  "adminSetModulePin", "Could not set the module PIN/password",
  async ({ facilityId, userId, module, pin, password }) =>
    (await api.post(`${base(facilityId)}/module-pin/staff/${userId}/${module}`, { pin, password })).data);

export const adminBulkSetModulePin = mk<
  F & { userId: string; pin?: string; password?: string; modules?: string[] },
  { modulesUpdated: string[] }
>("adminBulkSetModulePin", "Could not bulk-assign the module PIN/password",
  async ({ facilityId, userId, pin, password, modules }) =>
    (await api.post(`${base(facilityId)}/module-pin/staff/${userId}/bulk`, { pin, password, modules })).data);

export const adminResetModulePin = mk<F & { userId: string; module?: string }, { deleted: number }>(
  "adminResetModulePin", "Could not reset the module PIN/password",
  async ({ facilityId, userId, module }) => (await api.post(`${base(facilityId)}/module-pin/staff/${userId}/reset`, { module })).data);

/* ───────────────────────── module PIN/password: staff self-setup ───────────────────────── */

export const requestSelfPinOtp = mk<F, { sent: boolean }>("requestSelfPinOtp", "Could not send the OTP",
  async ({ facilityId }) => (await api.post(`${base(facilityId)}/module-pin/self/otp/request`)).data);

export const selfSetupModulePin = mk<F & { module: string; pin?: string; password?: string; otpCode: string }, { ok: boolean }>(
  "selfSetupModulePin", "Could not set your module PIN/password",
  async ({ facilityId, ...payload }) => (await api.post(`${base(facilityId)}/module-pin/self/setup`, payload)).data);

/* ───────────────────────── module PIN/password: the gate itself ───────────────────────── */

export const verifyModulePin = mk<F & { module: string; pin?: string; password?: string }, { ok: boolean; bypassed: boolean }>(
  "verifyModulePin", "Incorrect PIN or password",
  async ({ facilityId, module, pin, password }) => (await api.post(`${base(facilityId)}/module-pin/verify`, { module, pin, password })).data);

/* ───────────────────────── admin: audit logs ───────────────────────── */

export type AuditLogFilter = F & {
  userId?: string;
  module?: string;
  success?: boolean;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
};

export const fetchLoginLogs = mk<AuditLogFilter, SecurityPaged<AccessAttemptLogRow>>("fetchLoginLogs", "Failed to load login logs",
  async ({ facilityId, ...params }) => (await api.get(`${base(facilityId)}/audit-logs/login`, { params })).data);

export const fetchModuleAccessLogs = mk<AuditLogFilter, SecurityPaged<AccessAttemptLogRow>>("fetchModuleAccessLogs", "Failed to load module-access logs",
  async ({ facilityId, ...params }) => (await api.get(`${base(facilityId)}/audit-logs/module-access`, { params })).data);

/* ───────────────────────── slice ───────────────────────── */

interface SecurityState {
  modulePinSettings: ModulePinSettings | null;
  protectableModules: string[];
  paypointGrant: PaypointGrant | null;
  loginLogs: SecurityPaged<AccessAttemptLogRow>;
  moduleLogs: SecurityPaged<AccessAttemptLogRow>;
  listLoading: boolean;
  saving: boolean;
  error: string | null;
  message: string | null;
}

const emptyPage = <T,>(): SecurityPaged<T> => ({ rows: [], total: 0, page: 1, limit: 25, pages: 1 });

const initialState: SecurityState = {
  modulePinSettings: null,
  protectableModules: [],
  paypointGrant: null,
  loginLogs: emptyPage(),
  moduleLogs: emptyPage(),
  listLoading: false,
  saving: false,
  error: null,
  message: null,
};

const securitySlice = createSlice({
  name: "security",
  initialState,
  reducers: {
    clearSecurityError(s) {
      s.error = null;
    },
    hydratePaypointGrant(s, a: { payload: PaypointGrant | null }) {
      s.paypointGrant = a.payload;
    },
    clearPaypointGrant(s) {
      s.paypointGrant = null;
    },
    resetSecurity() {
      return initialState;
    },
  },
  extraReducers(b) {
    const fail = (s: SecurityState, a: any) => {
      s.saving = false;
      s.listLoading = false;
      s.error = (a.payload as string) || "Something went wrong";
    };

    b.addCase(fetchModulePinSettings.fulfilled, (s, a) => void (s.modulePinSettings = a.payload.data))
      .addCase(fetchModulePinSettings.rejected, fail)
      .addCase(saveModulePinSettings.fulfilled, (s, a) => void (s.modulePinSettings = a.payload.data))
      .addCase(saveModulePinSettings.rejected, fail)
      .addCase(fetchProtectableModules.fulfilled, (s, a) => void (s.protectableModules = a.payload.data.modules))
      .addCase(fetchProtectableModules.rejected, fail)
      .addCase(confirmPaypointOtp.fulfilled, (s, a) => void (s.paypointGrant = a.payload.data))
      .addCase(confirmPaypointOtp.rejected, fail)
      .addCase(fetchLoginLogs.pending, (s) => void (s.listLoading = true))
      .addCase(fetchLoginLogs.fulfilled, (s, a) => {
        s.listLoading = false;
        s.loginLogs = a.payload.data;
      })
      .addCase(fetchLoginLogs.rejected, fail)
      .addCase(fetchModuleAccessLogs.pending, (s) => void (s.listLoading = true))
      .addCase(fetchModuleAccessLogs.fulfilled, (s, a) => {
        s.listLoading = false;
        s.moduleLogs = a.payload.data;
      })
      .addCase(fetchModuleAccessLogs.rejected, fail);

    const writes = [
      requestPaypointOtp, adminSetModulePin, adminBulkSetModulePin, adminResetModulePin,
      requestSelfPinOtp, selfSetupModulePin, verifyModulePin,
    ];
    writes.forEach((thunk) => {
      b.addCase(thunk.pending, (s) => {
        s.saving = true;
        s.error = null;
      })
        .addCase(thunk.fulfilled, (s) => void (s.saving = false))
        .addCase(thunk.rejected, fail);
    });
  },
});

export const { clearSecurityError, hydratePaypointGrant, clearPaypointGrant, resetSecurity } = securitySlice.actions;
export default securitySlice.reducer;
