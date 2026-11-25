import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api, { getErrorMessage, type ApiSuccess } from "../services";
import type { BillingDepartment, BillingInvoice, BillingQuote } from "./billingSlice";

/* -------------------------------------------------------------------------- */
/*  CARTS-AND-TEMPLATES — client for the new patient-scoped department carts  */
/*  (pharmacy/labs/radiology) + templates + previously-used items.            */
/*                                                                            */
/*  Deliberately one slice for all of these (rather than spreading cart       */
/*  thunks across pharmacySlice/labsSlice/radiologySlice/billingSlice) to     */
/*  keep the new, closely-related "find patient → build cart → pay" flow in   */
/*  one place — see CARTS-AND-TEMPLATES-REPORT.md.                            */
/* -------------------------------------------------------------------------- */

export interface PatientLookupResult {
  _id: string;
  mrn: string;
  firstName: string;
  lastName: string;
  phone?: string;
  email?: string;
  allergies?: Array<{ substance: string; reaction?: string; severity?: string }>;
}

export interface RecentConsultation {
  _id: string;
  consultedAt: string;
  diagnosis?: string;
  recommendedDrugs: Array<{ name: string; dosage?: string }>;
  recommendedTests: Array<{ name: string }>;
}

export interface CartContext {
  patient: PatientLookupResult;
  recentConsultation: RecentConsultation | null;
}

export interface PharmacyCartItem {
  prescriptionItemId: string;
  drugId: string | null;
  name: string;
  quantity: number;
  onHand: number;
  inStock: boolean;
}
export interface PharmacyContext {
  patient: PatientLookupResult;
  prescription: { _id: string; rxNumber: string; status: string } | null;
  items: PharmacyCartItem[];
}
export interface PharmacyCartDrug {
  _id: string;
  code: string;
  genericName: string;
  brandName?: string;
  unit?: string;
  price: number;
  billable: boolean;
  onHand: number;
  inStock: boolean;
}
export interface CartPreview {
  priced: BillingQuote | null;
  outOfStock: Array<{ drugId?: string; name?: string; requested?: number; onHand: number }>;
  unbillable: Array<{ drugId?: string; name?: string; reason?: string }> | string[];
}

export interface LabRadiologyCatalogRow {
  _id: string;
  code: string;
  name: string;
  price: number;
  billable: boolean;
  [k: string]: unknown;
}

export interface BillTemplate {
  _id: string;
  name: string;
  department: BillingDepartment;
  description?: string;
  lines: Array<{ itemId: string; quantity: number }>;
  isActive: boolean;
}

export interface PreviouslyUsedItem {
  itemId: string;
  name: string;
  department: BillingDepartment;
  unitPrice: number;
  lastUsedAt: string;
  timesUsed: number;
  lastQuantity: number;
}

/* ───────────────────────── State ───────────────────────── */

interface CartsState {
  lookedUpPatient: PatientLookupResult | null;
  cartContext: CartContext | null;
  pharmacyContext: PharmacyContext | null;
  drugs: PharmacyCartDrug[];
  labTests: LabRadiologyCatalogRow[];
  radiologyStudies: LabRadiologyCatalogRow[];
  preview: CartPreview | null;
  templates: BillTemplate[];
  previouslyUsed: PreviouslyUsedItem[];
  loading: boolean;
  previewing: boolean;
  checkingOut: boolean;
  error: string | null;
}

const initialState: CartsState = {
  lookedUpPatient: null,
  cartContext: null,
  pharmacyContext: null,
  drugs: [],
  labTests: [],
  radiologyStudies: [],
  preview: null,
  templates: [],
  previouslyUsed: [],
  loading: false,
  previewing: false,
  checkingOut: false,
  error: null,
};

type F = { facilityId: string };

function mk<A, T>(type: string, fallback: string, fn: (arg: A) => Promise<ApiSuccess<T>>) {
  return createAsyncThunk<ApiSuccess<T>, A, { rejectValue: string }>(`carts/${type}`, async (arg, { rejectWithValue }) => {
    try {
      return await fn(arg);
    } catch (err) {
      return rejectWithValue(getErrorMessage(err, fallback));
    }
  });
}

/* ───────── patient lookup (shared across every workflow) ───────── */

export const lookupPatientByNumber = mk<F & { patientNumber: string }, PatientLookupResult>(
  "lookupPatientByNumber", "No patient found with this patient number",
  async ({ facilityId, patientNumber }) => (await api.get(`/companies/${facilityId}/patients/lookup/${encodeURIComponent(patientNumber)}`)).data,
);

export const fetchCartContext = mk<F & { patientId: string }, CartContext>(
  "fetchCartContext", "Could not load the patient's recent clinical context",
  async ({ facilityId, patientId }) => (await api.get(`/companies/${facilityId}/patients/${patientId}/cart-context`)).data,
);

/* ───────── pharmacy cart ───────── */

export const fetchPharmacyContext = mk<F & { patientId: string }, PharmacyContext>(
  "fetchPharmacyContext", "Could not load this patient's recent prescription",
  async ({ facilityId, patientId }) => (await api.get(`/companies/${facilityId}/pharmacy/cart/context/${patientId}`)).data,
);
export const browseDrugs = mk<F & { search?: string }, PharmacyCartDrug[]>(
  "browseDrugs", "Could not load the drug catalog",
  async ({ facilityId, search }) => (await api.get(`/companies/${facilityId}/pharmacy/cart/drugs`, { params: { search } })).data,
);
export const previewPharmacyCart = mk<F & { patientId?: string; lines: Array<{ drugId: string; quantity: number }> }, CartPreview>(
  "previewPharmacyCart", "Could not price the cart",
  async ({ facilityId, ...body }) => (await api.post(`/companies/${facilityId}/pharmacy/cart/preview`, body)).data,
);
export const checkoutPharmacyCart = mk<
  F & { patientId: string; prescriptionId?: string; lines: Array<{ drugId: string; quantity: number; prescriptionItemId?: string }>; notes?: string },
  { invoice: BillingInvoice; prescriptionId: string; outOfStock: unknown[]; unbillable: unknown[] }
>("checkoutPharmacyCart", "Could not create the pharmacy bill", async ({ facilityId, ...body }) =>
  (await api.post(`/companies/${facilityId}/pharmacy/cart/checkout`, body)).data);

/* ───────── labs cart ───────── */

export const fetchLabsCartContext = mk<F & { patientId: string }, { patient: PatientLookupResult; consultationId: string | null; suggested: LabRadiologyCatalogRow[] }>(
  "fetchLabsCartContext", "Could not load this patient's recommended tests",
  async ({ facilityId, patientId }) => (await api.get(`/companies/${facilityId}/labs/cart/context/${patientId}`)).data,
);
export const browseLabTests = mk<F & { search?: string }, LabRadiologyCatalogRow[]>(
  "browseLabTests", "Could not load the test catalog",
  async ({ facilityId, search }) => (await api.get(`/companies/${facilityId}/labs/cart/tests`, { params: { search } })).data,
);
export const previewLabsCart = mk<F & { patientId?: string; testCatalogIds: string[] }, CartPreview>(
  "previewLabsCart", "Could not price the cart",
  async ({ facilityId, ...body }) => (await api.post(`/companies/${facilityId}/labs/cart/preview`, body)).data,
);
export const checkoutLabsCart = mk<
  F & { patientId: string; consultationId?: string; testCatalogIds: string[]; priority?: "routine" | "urgent" | "stat"; notes?: string },
  { invoice: BillingInvoice; unbillable: string[] }
>("checkoutLabsCart", "Could not create the lab bill", async ({ facilityId, ...body }) =>
  (await api.post(`/companies/${facilityId}/labs/cart/checkout`, body)).data);

/* ───────── radiology cart ───────── */

export const fetchRadiologyCartContext = mk<F & { patientId: string }, { patient: PatientLookupResult }>(
  "fetchRadiologyCartContext", "Could not load this patient",
  async ({ facilityId, patientId }) => (await api.get(`/companies/${facilityId}/radiology/cart/context/${patientId}`)).data,
);
export const browseRadiologyStudies = mk<F & { search?: string; modality?: string }, LabRadiologyCatalogRow[]>(
  "browseRadiologyStudies", "Could not load the imaging catalog",
  async ({ facilityId, search, modality }) => (await api.get(`/companies/${facilityId}/radiology/cart/studies`, { params: { search, modality } })).data,
);
export const previewRadiologyCart = mk<F & { patientId?: string; catalogItemIds: string[] }, CartPreview>(
  "previewRadiologyCart", "Could not price the cart",
  async ({ facilityId, ...body }) => (await api.post(`/companies/${facilityId}/radiology/cart/preview`, body)).data,
);
export const checkoutRadiologyCart = mk<
  F & { patientId: string; consultationId?: string; catalogItemIds: string[]; clinicalIndication: string; priority?: "routine" | "urgent" | "stat"; notes?: string },
  { invoice: BillingInvoice; unbillable: string[] }
>("checkoutRadiologyCart", "Could not create the radiology bill", async ({ facilityId, ...body }) =>
  (await api.post(`/companies/${facilityId}/radiology/cart/checkout`, body)).data);

/* ───────── templates & previously-used (surgical/emergency/ward + everything else) ───────── */

export const fetchTemplates = mk<F & { department?: BillingDepartment; search?: string }, BillTemplate[]>(
  "fetchTemplates", "Could not load templates",
  async ({ facilityId, department, search }) => (await api.get(`/companies/${facilityId}/billing/templates`, { params: { department, search } })).data,
);
export const createTemplate = mk<F & { name: string; department: BillingDepartment; description?: string; lines: Array<{ itemId: string; quantity: number }> }, BillTemplate>(
  "createTemplate", "Could not save the template",
  async ({ facilityId, ...body }) => (await api.post(`/companies/${facilityId}/billing/templates`, body)).data,
);
export const deleteTemplate = mk<F & { id: string }, BillTemplate>(
  "deleteTemplate", "Could not remove the template",
  async ({ facilityId, id }) => (await api.delete(`/companies/${facilityId}/billing/templates/${id}`)).data,
);
export const previewTemplate = mk<F & { id: string; patientId?: string }, BillingQuote>(
  "previewTemplate", "Could not price the template",
  async ({ facilityId, id, patientId }) => (await api.get(`/companies/${facilityId}/billing/templates/${id}/preview`, { params: { patientId } })).data,
);
export const fetchPreviouslyUsed = mk<F & { patientId?: string; department?: BillingDepartment }, PreviouslyUsedItem[]>(
  "fetchPreviouslyUsed", "Could not load previously used items",
  async ({ facilityId, patientId, department }) => (await api.get(`/companies/${facilityId}/billing/previously-used`, { params: { patientId, department } })).data,
);

/* ───────────────────────── Slice ───────────────────────── */

const cartsSlice = createSlice({
  name: "carts",
  initialState,
  reducers: {
    resetCarts: () => initialState,
    clearLookedUpPatient(s) {
      s.lookedUpPatient = null;
      s.cartContext = null;
      s.pharmacyContext = null;
      s.preview = null;
    },
    clearCartPreview(s) {
      s.preview = null;
    },
  },
  extraReducers: (b) => {
    b.addCase(lookupPatientByNumber.fulfilled, (s, a) => { s.loading = false; s.lookedUpPatient = a.payload.data; s.error = null; });
    b.addCase(fetchCartContext.fulfilled, (s, a) => { s.loading = false; s.cartContext = a.payload.data; });
    b.addCase(fetchPharmacyContext.fulfilled, (s, a) => { s.loading = false; s.pharmacyContext = a.payload.data; });
    b.addCase(browseDrugs.fulfilled, (s, a) => { s.loading = false; s.drugs = a.payload.data; });
    b.addCase(browseLabTests.fulfilled, (s, a) => { s.loading = false; s.labTests = a.payload.data; });
    b.addCase(browseRadiologyStudies.fulfilled, (s, a) => { s.loading = false; s.radiologyStudies = a.payload.data; });
    b.addCase(fetchTemplates.fulfilled, (s, a) => { s.templates = a.payload.data; });
    b.addCase(fetchPreviouslyUsed.fulfilled, (s, a) => { s.previouslyUsed = a.payload.data; });

    for (const t of [previewPharmacyCart, previewLabsCart, previewRadiologyCart]) {
      b.addCase(t.pending, (s) => { s.previewing = true; s.error = null; });
      b.addCase(t.fulfilled, (s, a) => { s.previewing = false; s.preview = a.payload.data; });
      b.addCase(t.rejected, (s, a) => { s.previewing = false; s.preview = null; s.error = a.payload || "Could not price the cart"; });
    }
    for (const t of [checkoutPharmacyCart, checkoutLabsCart, checkoutRadiologyCart]) {
      b.addCase(t.pending, (s) => { s.checkingOut = true; s.error = null; });
      b.addCase(t.fulfilled, (s) => { s.checkingOut = false; });
      b.addCase(t.rejected, (s, a) => { s.checkingOut = false; s.error = a.payload || "Checkout failed"; });
    }
    // `.fulfilled` for these six is handled individually above (each needs to store its own payload
    // shape) — this loop only adds the shared `pending`/`rejected` behavior, so no action type gets a
    // second `.fulfilled` case (Redux Toolkit throws if `addCase` is called twice for the same type).
    for (const t of [lookupPatientByNumber, fetchCartContext, fetchPharmacyContext, browseDrugs, browseLabTests, browseRadiologyStudies]) {
      b.addCase(t.pending, (s) => { s.loading = true; s.error = null; });
      b.addCase(t.rejected, (s, a) => { s.loading = false; s.error = a.payload || "Something went wrong"; });
    }
  },
});

export const { resetCarts, clearLookedUpPatient, clearCartPreview } = cartsSlice.actions;
export default cartsSlice.reducer;
