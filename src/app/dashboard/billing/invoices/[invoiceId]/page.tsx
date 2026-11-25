"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Ban, ExternalLink, Pencil, Printer, Receipt, Send } from "lucide-react";
import {
  DEPARTMENT_LABELS,
  clearActiveInvoice,
  fetchInvoice,
  issueInvoice,
  voidInvoice,
} from "@/api/slices";
import { useAccess } from "@/hooks/useAccess";
import { useBilling } from "@/hooks/useBilling";
import { invoiceBackLinks, lineSourceLink } from "@/lib/billing/sourceLinks";
import { Modal } from "@/components/ui/items";
import PaymentPanel from "@/components/dashboard/billing/PaymentPanel";
import PayLinkPanel from "@/components/dashboard/billing/PayLinkPanel";

import {
  Alert,
  BillingPage,
  EmptyBox,
  FormField,
  GhostButton,
  InvoiceStatusPill,
  Pill,
  PrimaryButton,
  Row,
  SectionCard,
  TableCard,
  TextInput,
  Th,
  fmtDateTime,
  useBillingUI,
} from "@/components/dashboard/billing/BillingUI";
import InvoiceReceiptPrint from "@/components/billing/InvoiceReceiptPrint";

// TODO: wire this up to your real facility/settings source (context, API, env)
// instead of this placeholder — it feeds the "FROM" block and the payment
// details box on the printed receipt.
const FACILITY: {
  name: string;
  email?: string;
  address?: string[];
  phone?: string;
  website?: string;
  taxId?: string;
} = {
  name: "Medicules",
  email: "billing@medicules.com",
  address: [],
  website: "www.medicules.com",
};
const PAYMENT_DETAILS = {
  method: "Bank Transfer",
  bank: "",
  accountNumber: "",
  routingOrSwift: "",
};

export default function InvoiceDetailPage() {
  const router = useRouter();
  const params = useParams<{ invoiceId: string }>();
  const invoiceId = String(params?.invoiceId ?? "");
  const searchParams = useSearchParams();
  // Where the payment gate (PaymentLobbyModal) sent us from — pharmacy, labs, radiology, wherever a
  // clinical screen got blocked on an unpaid balance. Only ever follow it back into the dashboard.
  const returnTo = searchParams?.get("returnTo");
  const safeReturnTo = returnTo && returnTo.startsWith("/dashboard") ? returnTo : null;
  const { facilityId, billing, dispatch, act, money } = useBilling();
  const { can } = useAccess();
  const { ui, border } = useBillingUI();
  const { activeInvoice, detailLoading, saving, error } = billing;

  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState("");

  const load = useCallback(() => {
    if (facilityId && invoiceId)
      dispatch(fetchInvoice({ facilityId, invoiceId }));
  }, [dispatch, facilityId, invoiceId]);

  useEffect(() => {
    dispatch(clearActiveInvoice()); // never flash the previous invoice
    load();
    return () => {
      dispatch(clearActiveInvoice());
    };
  }, [dispatch, load]);

  const inv =
    activeInvoice && activeInvoice.invoice._id === invoiceId
      ? activeInvoice.invoice
      : null;
  const payments = activeInvoice?.payments ?? [];

  const back = (
    <div className="flex flex-wrap items-center gap-2">
      {safeReturnTo && (
        <GhostButton icon={ArrowLeft} href={safeReturnTo}>
          Back to where you were
        </GhostButton>
      )}
      <GhostButton icon={ArrowLeft} href="/dashboard/billing/invoices">
        All invoices
      </GhostButton>
    </div>
  );

  if (!inv) {
    return (
      <BillingPage
        title="Invoice"
        icon={Receipt}
        loading={detailLoading}
        loadingText="Loading invoice..."
        actions={back}
      >
        {!detailLoading && (
          <EmptyBox
            icon={Receipt}
            title="Invoice not found"
            hint={
              error ?? "It may belong to another facility or no longer exist."
            }
          />
        )}
      </BillingPage>
    );
  }

  const hasMoneyActivity =
    inv.amountPaid > 0 || payments.some((p) => p.status === "pending");
  const canVoid =
    can("billing.void") &&
    inv.status !== "void" &&
    inv.status !== "paid" &&
    !hasMoneyActivity;
  const canWrite = can("billing.write");
  // Pay-link create/revoke is its own backend permission (billing.collect), separate from
  // general billing.write — gate the UI on it too so a billing.write-only user doesn't see a
  // button that the server will 403 on.
  const canCollect = can("billing.collect");
  const cur = inv.currency;
  const backLinks = invoiceBackLinks(inv);

  const issue = async () => {
    const ok = await act(
      issueInvoice({ facilityId, invoiceId: inv._id }),
      "Invoice issued",
    );
    if (ok) load();
  };
  const doVoid = async () => {
    if (reason.trim().length < 3) return;
    const ok = await act(
      voidInvoice({ facilityId, invoiceId: inv._id, reason: reason.trim() }),
      "Invoice voided",
    );
    if (ok) {
      setVoiding(false);
      setReason("");
      load();
    }
  };

  return (
    <>
      {/* ---------------------------------------------------------------- */}
      {/* On-screen page — hidden entirely when printing (print:hidden)     */}
      {/* ---------------------------------------------------------------- */}
      <div className="print:hidden">
        <BillingPage
          title={inv.invoiceNumber ?? "Draft cart"}
          icon={Receipt}
          description={
            inv.patientSnapshot
              ? `${inv.patientSnapshot.name}${inv.patientSnapshot.mrn ? ` · ${inv.patientSnapshot.mrn}` : ""}`
              : "Walk-in sale"
          }
          loading={detailLoading && !inv}
          onRefresh={load}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {back}
              {inv.status === "draft" && canWrite && (
                <>
                  <GhostButton
                    icon={Pencil}
                    href={`/dashboard/billing/pos?draft=${inv._id}`}
                  >
                    Edit cart
                  </GhostButton>
                  <PrimaryButton icon={Send} onClick={issue} disabled={saving}>
                    Issue invoice
                  </PrimaryButton>
                </>
              )}
              {canWrite && canCollect && (
                <PayLinkPanel
                  invoiceId={inv._id}
                  payable={
                    inv.status === "issued" || inv.status === "partially_paid"
                  }
                />
              )}
              {inv.status !== "draft" && (
                <GhostButton icon={Printer} onClick={() => window.print()}>
                  Print receipt
                </GhostButton>
              )}
              {canVoid && (
                <GhostButton icon={Ban} danger onClick={() => setVoiding(true)}>
                  Void
                </GhostButton>
              )}
            </div>
          }
        >
          <div className="flex flex-wrap items-center gap-3">
            <InvoiceStatusPill status={inv.status} />
            {inv.issuedAt && (
              <span className="text-xs opacity-55">
                Issued {fmtDateTime(inv.issuedAt)}
              </span>
            )}
            {inv.paidAt && (
              <span className="text-xs opacity-55">
                · Paid {fmtDateTime(inv.paidAt)}
              </span>
            )}
          </div>

          {backLinks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] opacity-50">Back to:</span>
              {backLinks.map((l) => (
                <GhostButton key={l.href} icon={ArrowLeft} href={l.href}>
                  {l.label}
                </GhostButton>
              ))}
            </div>
          )}

          {inv.status === "draft" && (
            <Alert tone="info">
              This is a saved cart, not yet an invoice. Issue it to lock the
              bill and take payment — prices are re-checked against the catalog
              when you do.
            </Alert>
          )}
          {inv.status === "void" && (
            <Alert tone="danger">
              <b>Voided</b> {fmtDateTime(inv.voidedAt)} — {inv.voidReason}
            </Alert>
          )}
          {inv.overpaid && (
            <Alert tone="warning">
              More money was collected than this invoice&apos;s total. The extra
              needs to be refunded manually — refunds aren&apos;t handled in
              this system yet.
            </Alert>
          )}

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-5 md:col-span-2 lg:col-span-2">
              <SectionCard title="Items">
                <div className="-mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0">
                  <TableCard minWidth={480}>
                    <thead>
                      <tr>
                        <Th>Item</Th>
                        <Th className="text-right">Price</Th>
                        <Th className="text-right">Qty</Th>
                        <Th className="text-right">Discount</Th>
                        <Th className="text-right">Amount</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {inv.lines.map((l, i) => {
                        const viewLink = lineSourceLink(l, inv.patientId);
                        return (
                        <tr
                          key={`${l.itemId}-${i}`}
                          className="border-t"
                          style={{ borderColor: border }}
                        >
                          <td className="px-3 py-3">
                            <p className="font-medium">{l.name}</p>
                            <p className="text-[11px] opacity-50">
                              <span className="font-mono">{l.itemId}</span> ·{" "}
                              {DEPARTMENT_LABELS[l.department] ?? l.department}
                              {viewLink && (
                                <>
                                  {" · "}
                                  <a
                                    href={viewLink.href}
                                    className="inline-flex items-center gap-0.5 underline underline-offset-2 opacity-80 hover:opacity-100"
                                  >
                                    View {viewLink.label.toLowerCase()} <ExternalLink size={10} />
                                  </a>
                                </>
                              )}
                            </p>
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">
                            {money(l.unitPrice, cur)}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">
                            {l.quantity}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">
                            {l.discount > 0
                              ? `− ${money(l.discount, cur)}`
                              : "—"}
                          </td>
                          <td className="px-3 py-3 text-right font-semibold tabular-nums">
                            {money(l.net, cur)}
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </TableCard>
                </div>
              </SectionCard>

              <PaymentPanel
                invoice={inv}
                payments={payments}
                onChanged={load}
              />
            </div>

            <div className="space-y-5">
              <SectionCard title="Summary">
                <div className="space-y-2.5">
                  <Row label="Subtotal" value={money(inv.subtotal, cur)} />
                  {inv.appliedDiscounts.map((d, i) => (
                    <Row
                      key={i}
                      muted
                      label={
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          {d.name}
                          {d.code && <Pill label={d.code} color="#7c3aed" />}
                          {d.kind === "manual" && (
                            <Pill label="manual" color="#d97706" />
                          )}
                        </span>
                      }
                      value={`− ${money(d.amount, cur)}`}
                    />
                  ))}
                  <div
                    className="my-2 border-t"
                    style={{ borderColor: border }}
                  />
                  <Row strong label="Total" value={money(inv.total, cur)} />
                  <Row label="Paid" value={money(inv.amountPaid, cur)} />
                  {inv.status !== "draft" && inv.status !== "void" && (
                    <Row
                      strong
                      label="Balance due"
                      value={money(inv.balance, cur)}
                    />
                  )}
                </div>
                {inv.appliedDiscounts.some(
                  (d) => d.kind === "manual" && d.reason,
                ) && (
                  <p
                    className="rounded-xl p-3 text-[11px] opacity-70"
                    style={{ backgroundColor: ui.inner }}
                  >
                    Manual discount reason:{" "}
                    {
                      inv.appliedDiscounts.find((d) => d.kind === "manual")
                        ?.reason
                    }
                  </p>
                )}
              </SectionCard>

              <SectionCard title="Details">
                <dl className="space-y-2 text-xs">
                  {inv.patientSnapshot?.phone && (
                    <div className="flex justify-between gap-3">
                      <dt className="opacity-55">Phone</dt>
                      <dd>{inv.patientSnapshot.phone}</dd>
                    </div>
                  )}
                  {inv.patientSnapshot?.email && (
                    <div className="flex justify-between gap-3">
                      <dt className="opacity-55">Email</dt>
                      <dd className="truncate">{inv.patientSnapshot.email}</dd>
                    </div>
                  )}
                  {inv.familySize && (
                    <div className="flex justify-between gap-3">
                      <dt className="opacity-55">Family size</dt>
                      <dd>{inv.familySize}</dd>
                    </div>
                  )}
                  {inv.couponCodes.length > 0 && (
                    <div className="flex justify-between gap-3">
                      <dt className="opacity-55">Coupons</dt>
                      <dd>{inv.couponCodes.join(", ")}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3">
                    <dt className="opacity-55">Created</dt>
                    <dd>{fmtDateTime(inv.createdAt)}</dd>
                  </div>
                  {inv.notes && (
                    <p
                      className="rounded-xl p-3 opacity-80"
                      style={{ backgroundColor: ui.inner }}
                    >
                      {inv.notes}
                    </p>
                  )}
                </dl>
              </SectionCard>
            </div>
          </div>

          <Modal
            open={voiding}
            title="Void this invoice?"
            onClose={() => !saving && setVoiding(false)}
            ui={ui}
            maxWidth="max-w-sm"
            z={60}
          >
            <div className="space-y-4">
              <Alert tone="warning">
                Voiding cancels the bill. It can&apos;t be undone, and an
                invoice that has any payment can&apos;t be voided.
              </Alert>
              <FormField
                label="Reason *"
                hint={
                  reason.trim().length < 3 ? "At least 3 characters" : undefined
                }
              >
                <TextInput
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                  autoFocus
                />
              </FormField>
              <div className="flex justify-end gap-2">
                <GhostButton
                  onClick={() => setVoiding(false)}
                  disabled={saving}
                >
                  Cancel
                </GhostButton>
                <PrimaryButton
                  onClick={doVoid}
                  disabled={saving || reason.trim().length < 3}
                >
                  Void invoice
                </PrimaryButton>
              </div>
            </div>
          </Modal>
        </BillingPage>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Print-only receipt — invisible on screen, the ONLY thing visible  */}
      {/* in the print/PDF output ("Print receipt" button calls window.print) */}
      {/* ---------------------------------------------------------------- */}
      <div className="hidden print:block">
        <InvoiceReceiptPrint
          invoice={inv}
          facility={FACILITY}
          payment={PAYMENT_DETAILS}
          departmentLabels={DEPARTMENT_LABELS}
          money={money}
        />
      </div>
    </>
  );
}
