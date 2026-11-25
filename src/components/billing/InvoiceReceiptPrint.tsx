// src/components/dashboard/billing/InvoiceReceiptPrint.tsx
"use client";

/* -------------------------------------------------------------------------- */
/*  <InvoiceReceiptPrint />                                                    */
/*  Printable receipt laid out like the reference "Runey" invoice template:   */
/*  animated cover banner, FROM / BILL TO, line items, totals, payment         */
/*  details, notes, brand footer.                                             */
/*                                                                              */
/*  - No box-shadows anywhere (flat borders only).                            */
/*  - Fluid/responsive: full width on phones, caps out at a receipt-shaped     */
/*    max width on desktop and print (close to A4/Letter portrait).           */
/*  - Automatically reads `theme` ("dark" | "light") and `primaryColor` from  */
/*    ThemeProvider via `useTheme()`, while allowing an optional `mode` prop  */
/*    override if a user toggles a preview switch.                            */
/*  - Lives in two states:                                                    */
/*      1) On screen inside a modal/panel, so staff can preview it.           */
/*      2) `hidden print:block` copy that is the ONLY thing visible when the  */
/*         browser print dialog (window.print) runs.                          */
/* -------------------------------------------------------------------------- */

import InvoiceCover from "./InvoiceCover";
import { useTheme } from "@/contexts/theme-context";

export type ReceiptMode = "dark" | "light";

export type ReceiptLine = {
  itemId: string;
  name: string;
  department: string;
  unitPrice: number;
  quantity: number;
  discount: number;
  net: number;
};

export type ReceiptDiscount = {
  name: string;
  code?: string;
  kind: "manual" | string;
  amount: number;
  reason?: string;
};

export type ReceiptInvoice = {
  invoiceNumber?: string;
  status: string;
  currency: string;
  patientSnapshot?: {
    name: string;
    mrn?: string;
    phone?: string;
    email?: string;
  };
  lines: ReceiptLine[];
  subtotal: number;
  appliedDiscounts: ReceiptDiscount[];
  total: number;
  amountPaid: number;
  balance: number;
  issuedAt?: string;
  dueAt?: string;
  createdAt: string;
  notes?: string;
  familySize?: number;
  couponCodes: string[];
};

export type FacilityInfo = {
  name: string;
  email?: string;
  address?: string[];
  phone?: string;
  website?: string;
  taxId?: string;
};

export type PaymentDetails = {
  method?: string;
  bank?: string;
  accountNumber?: string;
  routingOrSwift?: string;
};

function fmtDate(d?: string) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const PALETTE: Record<
  ReceiptMode,
  {
    card: string;
    border: string;
    text: string;
    muted50: string;
    muted60: string;
    muted70: string;
    faint: string;
    hairline: string;
    rowLine: string;
    chipBorder: string;
    noteBg: string;
  }
> = {
  dark: {
    card: "bg-[#0b0b0c] text-white",
    border: "border-white/10",
    text: "text-white",
    muted50: "text-white/50",
    muted60: "text-white/60",
    muted70: "text-white/70",
    faint: "text-white/40",
    hairline: "border-white/15",
    rowLine: "border-white/5",
    chipBorder: "border-white/20",
    noteBg: "bg-white/5",
  },
  light: {
    card: "bg-white text-[#111111]",
    border: "border-black/10",
    text: "text-[#111111]",
    muted50: "text-black/50",
    muted60: "text-black/60",
    muted70: "text-black/70",
    faint: "text-black/40",
    hairline: "border-black/15",
    rowLine: "border-black/5",
    chipBorder: "border-black/20",
    noteBg: "bg-black/5",
  },
};

export default function InvoiceReceiptPrint({
  invoice,
  facility,
  payment,
  departmentLabels = {},
  money,
  mode,
  className = "",
}: {
  invoice: ReceiptInvoice;
  facility: FacilityInfo;
  payment?: PaymentDetails;
  departmentLabels?: Record<string, string>;
  money: (amount: number, currency: string) => string;
  /** Optional override — defaults to the active theme from ThemeProvider ("dark" | "light"). */
  mode?: ReceiptMode;
  className?: string;
}) {
  const { theme, primaryColor } = useTheme();
  const activeMode: ReceiptMode = mode ?? theme;

  const cur = invoice.currency;
  const c = PALETTE[activeMode];
  const manualDiscountReason = invoice.appliedDiscounts.find(
    (d) => d.kind === "manual" && d.reason,
  )?.reason;

  return (
    <div
      data-receipt-theme={activeMode}
      className={`mx-auto w-full max-w-[720px] border ${c.border} ${c.card} [print-color-adjust:exact] [-webkit-print-color-adjust:exact] ${className}`}
    >
      {/* Cover banner — the animated Cells component (always dark) */}
      <InvoiceCover />

      <div className="px-5 py-6 sm:px-8 sm:py-8">
        {/* Logo + invoice number row */}
        <div className="flex items-center justify-between">
          <div
            style={{ borderColor: primaryColor, color: primaryColor }}
            className="flex h-9 w-9 items-center justify-center rounded-full border text-xs font-bold"
          >
            {facility.name?.[0] ?? "M"}
          </div>
          {invoice.invoiceNumber && (
            <span className={`text-xs tracking-wide ${c.muted60}`}>
              {invoice.invoiceNumber}
            </span>
          )}
        </div>

        <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">
          INVOICE
        </h1>

        {/* FROM / BILL TO / dates */}
        <div className="mt-6 grid grid-cols-1 gap-6 text-xs sm:grid-cols-3">
          <div>
            <p className={`mb-1 tracking-wide ${c.muted50}`}>FROM</p>
            <p className="font-semibold">{facility.name}</p>
            {facility.email && <p className={c.muted70}>{facility.email}</p>}
            {facility.address?.map((line) => (
              <p key={line} className={c.muted70}>
                {line}
              </p>
            ))}
            {facility.phone && <p className={c.muted70}>{facility.phone}</p>}
            {facility.website && (
              <p className={c.muted70}>{facility.website}</p>
            )}
            {facility.taxId && <p className={c.muted70}>{facility.taxId}</p>}
          </div>

          <div>
            <p className={`mb-1 tracking-wide ${c.muted50}`}>BILL TO</p>
            <p className="font-semibold">
              {invoice.patientSnapshot?.name ?? "Walk-in"}
            </p>
            {invoice.patientSnapshot?.mrn && (
              <p className={c.muted70}>{invoice.patientSnapshot.mrn}</p>
            )}
            {invoice.patientSnapshot?.phone && (
              <p className={c.muted70}>{invoice.patientSnapshot.phone}</p>
            )}
            {invoice.patientSnapshot?.email && (
              <p className={`truncate ${c.muted70}`}>
                {invoice.patientSnapshot.email}
              </p>
            )}
          </div>

          <div className="sm:text-right">
            <p className={`tracking-wide ${c.muted50}`}>ISSUED</p>
            <p className="mb-2 font-medium">{fmtDate(invoice.issuedAt)}</p>
            <p className={`tracking-wide ${c.muted50}`}>DUE</p>
            <p className="font-medium">{fmtDate(invoice.dueAt)}</p>
          </div>
        </div>

        {/* Line items */}
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-xs sm:text-sm">
            <thead>
              <tr className={`border-b ${c.hairline} text-left ${c.muted50}`}>
                <th className="py-2 font-normal tracking-wide">DESCRIPTION</th>
                <th className="py-2 text-right font-normal tracking-wide">
                  QTY
                </th>
                <th className="py-2 text-right font-normal tracking-wide">
                  RATE
                </th>
                <th className="py-2 text-right font-normal tracking-wide">
                  AMOUNT
                </th>
              </tr>
            </thead>
            <tbody>
              {invoice.lines.map((l, i) => (
                <tr
                  key={`${l.itemId}-${i}`}
                  className={`border-b ${c.rowLine}`}
                >
                  <td className="py-3 pr-2">
                    <p>{l.name}</p>
                    <p className={`text-[10px] ${c.faint}`}>
                      {departmentLabels[l.department] ?? l.department}
                    </p>
                  </td>
                  <td className="py-3 text-right tabular-nums">{l.quantity}</td>
                  <td className="py-3 text-right tabular-nums">
                    {money(l.unitPrice, cur)}
                  </td>
                  <td className="py-3 text-right font-semibold tabular-nums">
                    {money(l.net, cur)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-4 flex justify-end">
          <div className="w-full max-w-xs space-y-2 text-xs sm:text-sm">
            <div className={`flex justify-between ${c.muted70}`}>
              <span>Subtotal</span>
              <span className="tabular-nums">
                {money(invoice.subtotal, cur)}
              </span>
            </div>
            {invoice.appliedDiscounts.map((d, i) => (
              <div key={i} className={`flex justify-between ${c.muted50}`}>
                <span>
                  {d.name}
                  {d.code ? ` (${d.code})` : ""}
                </span>
                <span className="tabular-nums">− {money(d.amount, cur)}</span>
              </div>
            ))}
            <div className={`border-t ${c.hairline} pt-2`} />
            <div className="flex justify-between text-base font-semibold">
              <span>Total</span>
              <span style={{ color: primaryColor }} className="tabular-nums">
                {money(invoice.total, cur)}
              </span>
            </div>
            {invoice.status !== "draft" && (
              <div className={`flex justify-between ${c.muted70}`}>
                <span>Paid</span>
                <span className="tabular-nums">
                  {money(invoice.amountPaid, cur)}
                </span>
              </div>
            )}
            {invoice.status !== "draft" && invoice.status !== "void" && (
              <div className="flex justify-between font-semibold">
                <span>Balance due</span>
                <span className="tabular-nums">
                  {money(invoice.balance, cur)}
                </span>
              </div>
            )}
          </div>
        </div>

        {manualDiscountReason && (
          <p className={`mt-4 ${c.noteBg} p-3 text-[11px] ${c.muted70}`}>
            Manual discount reason: {manualDiscountReason}
          </p>
        )}

        {/* Payment details */}
        {payment &&
          (payment.method || payment.bank || payment.accountNumber) && (
            <div className="mt-8 text-xs">
              <p className={`mb-2 tracking-wide ${c.muted50}`}>
                PAYMENT DETAILS
              </p>
              {payment.method && <p>Payment Method: {payment.method}</p>}
              {payment.bank && <p>Bank: {payment.bank}</p>}
              {payment.accountNumber && <p>Account: {payment.accountNumber}</p>}
              {payment.routingOrSwift && (
                <p>Routing/SWIFT: {payment.routingOrSwift}</p>
              )}
            </div>
          )}

        {/* Notes */}
        {invoice.notes && (
          <div className="mt-6 text-xs">
            <p className={`mb-2 tracking-wide ${c.muted50}`}>NOTES</p>
            <p className={c.muted70}>{invoice.notes}</p>
          </div>
        )}
      </div>

      <div
        className={`flex items-center justify-center border-t ${c.border} py-6`}
      >
        <span className="text-sm font-bold tracking-wide">{facility.name}</span>
      </div>
    </div>
  );
}
