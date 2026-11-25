/**
 * Payment Gating / Billing Lobby — shared types + a tiny framework-free event emitter.
 *
 * The axios response interceptor (api/services.ts) runs outside React and can't call hooks, so when
 * it sees a 402 PAYMENT_REQUIRED it hands the `gate` payload to this emitter. `usePaymentGate` (and
 * `PaymentLobbyModal`) subscribe to it. Kept here (not in billingSlice.ts) because it has nothing to
 * do with Redux — it's a cross-cutting "interrupt" that any screen's submit call can trigger.
 */
import type { BillingDepartment } from "@/api/slices/billingSlice";

export interface PaymentGateOutstandingInvoice {
  invoiceId: string;
  invoiceNumber?: string;
  balance: number;
  currency: string;
  status: string;
}

export interface PaymentGateInfo {
  department: BillingDepartment;
  cleared: false;
  mode: "hard" | "soft";
  totalOutstanding: number;
  currency: string;
  outstanding: PaymentGateOutstandingInvoice[];
}

/** The full 402 error body shape, as sent by the gated clinical routes. */
export interface PaymentRequiredErrorBody {
  code: "PAYMENT_REQUIRED";
  message?: string;
  gate: PaymentGateInfo;
}

export function isPaymentRequiredBody(body: unknown): body is PaymentRequiredErrorBody {
  return !!body && typeof body === "object" && (body as any).code === "PAYMENT_REQUIRED" && !!(body as any).gate;
}

/** One gate event as broadcast to listeners — includes where it came from, for display/debugging. */
export interface PaymentGateEvent {
  gate: PaymentGateInfo;
  /** the request URL that got blocked, e.g. "/companies/123/consultations" */
  requestUrl?: string;
  at: number;
}

type Listener = (event: PaymentGateEvent) => void;

const listeners = new Set<Listener>();

export function emitPaymentGate(event: PaymentGateEvent) {
  listeners.forEach((l) => l(event));
}

export function subscribePaymentGate(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
