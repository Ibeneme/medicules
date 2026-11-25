/**
 * "Where did this charge come from, and where do I go back to?"
 *
 * Invoice lines (and, for the credit/queue flow, the invoice itself) carry a `source`/
 * `consumedByModel`+`consumedByRefId` pointer back to the clinical record the charge was for —
 * see IInvoiceLine.source and Invoice.consumedByModel in modules/billing/schemas/invoice.schema.ts.
 * This turns that pointer into a concrete { label, href } the UI can render as a link, so staff who
 * got routed here from pharmacy/labs/radiology/a consultation (via the payment gate, or just billing
 * someone directly) can jump straight back to the specific record once the bill is settled.
 *
 * Two historical gaps this deliberately leaves unlinked (returns null, not a broken link):
 *  - pre-fulfillment cart modules ("laboratory-cart" / "radiology-cart") — the refId is a JSON blob
 *    keyed by catalog item, not a real record id yet; fulfillment.service.ts re-points these to the
 *    real LabRequest/ImagingRequest id the moment the invoice is paid.
 *  - invoices paid before that re-pointing existed — there's no record id to recover for those.
 */
import type { BillingInvoice, BillingLine } from "@/api/slices/billingSlice";

export interface SourceLink {
  label: string;
  href: string;
}

function linkFor(module: string | undefined, refId: string | undefined, patientId: string | undefined): SourceLink | null {
  if (!module || !refId) return null;
  switch (module) {
    case "consultation":
      return patientId ? { label: "Consultation", href: `/dashboard/patients/${patientId}/consultations/${refId}` } : null;
    case "pharmacy":
      return { label: "Prescription", href: `/dashboard/pharmacy/prescriptions/${refId}` };
    case "labs":
      return { label: "Lab request", href: `/dashboard/labs/requests/${refId}` };
    case "radiology":
      return { label: "Radiology request", href: `/dashboard/radiology/requests/${refId}` };
    default:
      // "pharmacy-cart" doesn't exist (pharmacy lines use 'pharmacy' from checkout onward), but
      // "laboratory-cart" / "radiology-cart" do, until fulfillment rewrites them — not resolvable yet.
      return null;
  }
}

/** One invoice line's "view source" link, or null if this line's charge isn't tied to a specific record
 * (a walk-in catalog sale, a manual line item, or a not-yet-fulfilled cart line). */
export function lineSourceLink(line: Pick<BillingLine, "source">, patientId: string | undefined): SourceLink | null {
  return linkFor(line.source?.module, line.source?.refId, patientId);
}

const CONSUMED_MODULE: Record<NonNullable<BillingInvoice["consumedByModel"]>, string> = {
  Consultation: "consultation",
  LabRequest: "labs",
  ImagingRequest: "radiology",
};

/**
 * Every distinct place this invoice's money is "for", deduplicated by href — one chip per unique
 * destination. Prefers the invoice-level credit link (consumedByModel/consumedByRefId, set once a
 * consultation/lab/imaging credit is redeemed) since that's the single authoritative answer for a
 * credit invoice; falls back to scanning the line items for a cart-born invoice.
 */
export function invoiceBackLinks(invoice: Pick<BillingInvoice, "patientId" | "lines" | "consumedByModel" | "consumedByRefId">): SourceLink[] {
  const seen = new Map<string, SourceLink>();
  const add = (link: SourceLink | null) => {
    if (link && !seen.has(link.href)) seen.set(link.href, link);
  };

  if (invoice.consumedByModel && invoice.consumedByRefId) {
    add(linkFor(CONSUMED_MODULE[invoice.consumedByModel], invoice.consumedByRefId, invoice.patientId));
  }
  for (const line of invoice.lines) add(lineSourceLink(line, invoice.patientId));

  return [...seen.values()];
}
