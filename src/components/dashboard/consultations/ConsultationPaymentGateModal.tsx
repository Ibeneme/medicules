"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { useAccess } from "@/hooks/useAccess";
import { useBilling } from "@/hooks/useBilling";
import { Modal, CustomDropdown } from "@/components/ui/items";
import api, { getErrorMessage } from "@/api/services";
import {
  fetchPickerItems,
  quoteCart,
  createInvoice,
  payInvoiceCash,
  payInvoiceOnline,
  confirmCashPayment,
  reconcileInvoice,
} from "@/api/slices";
import {
  Alert,
  GhostButton,
  PrimaryButton,
  useBillingUI,
} from "@/components/dashboard/billing/BillingUI";
import { PRIMARY_COLOR } from "@/constants/colors";

/**
 * Tag used on each line of a "group bill" invoice — several patients' consultation fees combined
 * onto ONE shared receipt (family/friends paying together), with no top-level `patientId` on the
 * invoice. Must match GROUP_BILL_SOURCE_MODULE in the server's credit.service.ts exactly — the
 * credit lookup only recognizes a line as a per-patient credit when this string matches.
 */
const GROUP_BILL_SOURCE_MODULE = "consultation-group-bill";

type GroupPhase =
  | { kind: "idle" }
  | { kind: "quoting" }
  | { kind: "quoted"; amount: number; discount: number; currency: string }
  | {
      kind: "cash_pending";
      transactionId: string;
      amount: number;
      currency: string;
    }
  | { kind: "online_pending"; invoiceId: string; authorizationUrl?: string }
  | { kind: "error"; message: string };

interface GatePatient {
  _id: string;
  firstName?: string;
  lastName?: string;
  mrn?: string;
  email?: string;
}

type Phase =
  | { kind: "checking" }
  | { kind: "cleared"; reason: "credit" | "just_paid" }
  | {
      kind: "needs_payment";
      amount: number;
      discount: number;
      currency: string;
    }
  | {
      kind: "cash_pending";
      transactionId: string;
      amount: number;
      currency: string;
    }
  | { kind: "online_pending"; invoiceId: string; authorizationUrl?: string }
  | { kind: "no_item" }
  | { kind: "error"; message: string };

/**
 * Per-patient "pay (or use an existing credit) before you can proceed" gate for the batch
 * "Select Patients" screen. Reuses the exact credit system the single-patient `/consultations/start`
 * flow already uses (findActiveCredit via the new read-only payment-preview endpoint), and the same
 * cash/online payment thunks the invoice detail page's PaymentPanel uses — just surfaced here, per
 * selected patient, in one modal, with the real fee (discount-adjusted) shown up front.
 *
 * Staff can also switch to a single combined receipt for 2+ patients at once (family/friends paying
 * together) instead of one invoice per patient — see `billMode` below.
 */
export function ConsultationPaymentGateModal({
  open,
  patients,
  facilityId,
  onClose,
  onAllCleared,
}: {
  open: boolean;
  patients: GatePatient[];
  facilityId: string;
  onClose: () => void;
  onAllCleared: () => void;
}) {
  const dispatch = useAppDispatch();
  const { ui } = useBillingUI();
  const { money } = useBilling();
  const { can } = useAccess();
  const canCollect = can("billing.collect");
  const pickerItems = useAppSelector((s) => s.billing.pickerItems);

  console.log(patients, 'patients')
  const [selectedItemId, setSelectedItemId] = useState<string>("");
  const [phases, setPhases] = useState<Record<string, Phase>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState<"cash" | "online" | null>(null);
  const [emailDrafts, setEmailDrafts] = useState<Record<string, string>>({});
  /**
   * The patient's email straight from their record on the server (returned by the
   * payment-preview check below) — authoritative, so once we have it staff never have to type it
   * in again just to send a Paystack receipt. Keyed by patient id.
   */
  const [serverEmails, setServerEmails] = useState<Record<string, string>>({});

  /**
   * "separate" (default): every patient gets their own invoice, as before. "combined": every
   * patient currently awaiting payment is bundled onto ONE shared receipt — for families or
   * friends paying together — instead of one invoice each. Switching back to "separate" just
   * hides the combined card; it doesn't touch any invoice already created.
   */
  const [billMode, setBillMode] = useState<"separate" | "combined">("separate");
  const [groupPhase, setGroupPhase] = useState<GroupPhase>({ kind: "idle" });
  const [groupBusy, setGroupBusy] = useState(false);
  const [groupEmail, setGroupEmail] = useState("");
  const [groupInvolvedIds, setGroupInvolvedIds] = useState<string[]>([]);

  const consultationItems = useMemo(
    () => pickerItems.filter((i) => i.department === "consultation"),
    [pickerItems],
  );

  // Seed emailDrafts for any selected patients that have an email on file.
  useEffect(() => {
    if (!open || patients.length === 0) return;
    setEmailDrafts((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const p of patients) {
        if (next[p._id] === undefined && p.email?.trim()) {
          next[p._id] = p.email.trim();
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [open, patients]);

  // Load the active consultation price catalog once when the modal opens.
  useEffect(() => {
    if (!open || !facilityId) return;
    dispatch(fetchPickerItems({ facilityId, department: "consultation" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, facilityId]);

  useEffect(() => {
    if (!selectedItemId && consultationItems.length > 0)
      setSelectedItemId(consultationItems[0].itemId);
  }, [consultationItems, selectedItemId]);

  // Re-check every selected patient whenever the modal opens or the chosen fee item changes.
  useEffect(() => {
    if (!open || !facilityId) return;
    patients.forEach((p) => void checkPatient(p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, facilityId, selectedItemId, patients.map((p) => p._id).join(",")]);

  /** Email to use for this patient's Paystack receipt: the server's on-file record first (never
   * re-asked for once known), then whatever staff may have typed, then the prop as a last resort. */
  const emailFor = (p: GatePatient) =>
    (serverEmails[p._id] ?? emailDrafts[p._id] ?? p.email ?? "").trim();

  const checkPatient = async (p: GatePatient) => {
    setPhases((s) => ({ ...s, [p._id]: { kind: "checking" } }));
    try {
      const { data } = await api.get<{
        data: { cleared: boolean; reason: string; email?: string };
      }>(
        `/companies/${facilityId}/patients/${p._id}/consultations/payment-preview`,
      );
      if (data?.data?.email?.trim()) {
        const serverEmail = data.data.email.trim();
        setServerEmails((s) =>
          s[p._id] === serverEmail ? s : { ...s, [p._id]: serverEmail },
        );
      }
      if (data?.data?.cleared) {
        setPhases((s) => ({
          ...s,
          [p._id]: { kind: "cleared", reason: "credit" },
        }));
        return;
      }
      if (!selectedItemId) {
        // Catalog not loaded yet, or the facility has no active "consultation" price item at all —
        // don't block clinical care on a billing setup gap; proceed, flagged.
        if (consultationItems.length === 0 && pickerItems !== undefined) {
          setPhases((s) => ({ ...s, [p._id]: { kind: "no_item" } }));
        }
        return;
      }
      const q = await dispatch(
        quoteCart({
          facilityId,
          cart: {
            lines: [{ itemId: selectedItemId, quantity: 1 }],
            patientId: p._id,
          },
        }),
      ).unwrap();
      setPhases((s) => ({
        ...s,
        [p._id]: {
          kind: "needs_payment",
          amount: q.data.total,
          discount: q.data.discountTotal,
          currency: q.data.currency,
        },
      }));
    } catch (e) {
      setPhases((s) => ({
        ...s,
        [p._id]: {
          kind: "error",
          message: getErrorMessage(e, "Could not check payment status"),
        },
      }));
    }
  };

  const allCleared =
    patients.length > 0 &&
    patients.every((p) => {
      const ph = phases[p._id];
      return ph && (ph.kind === "cleared" || ph.kind === "no_item");
    });

  const pending = useMemo(
    () => patients.filter((p) => phases[p._id]?.kind === "needs_payment"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [patients, phases],
  );

  // Pre-fill combined receipt email from pending/selected patients' on-file emails if blank.
  useEffect(() => {
    if (billMode === "combined" && !groupEmail.trim()) {
      const firstEmail =
        pending.map(emailFor).find(Boolean) ||
        patients.map(emailFor).find(Boolean) ||
        "";
      if (firstEmail) setGroupEmail(firstEmail);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billMode, pending, patients, groupEmail, serverEmails]);

  /** The combined cart: one consultation-fee line per pending patient, each tagged back to them. */
  const groupCartLines = () =>
    pending.map((p) => ({
      itemId: selectedItemId,
      quantity: 1,
      source: { module: GROUP_BILL_SOURCE_MODULE, refId: p._id },
    }));

  // Combined mode only makes sense for 2+ pending patients — dropping below that resets the toggle.
  useEffect(() => {
    if (billMode === "combined" && pending.length < 2) setBillMode("separate");
  }, [billMode, pending.length]);

  // Re-price the combined bill whenever "combined" mode is active and who's pending (or the fee
  // item) changes.
  useEffect(() => {
    if (billMode !== "combined" || pending.length < 2 || !selectedItemId)
      return;
    let cancelled = false;
    setGroupPhase({ kind: "quoting" });
    dispatch(quoteCart({ facilityId, cart: { lines: groupCartLines() } }))
      .unwrap()
      .then((q) => {
        if (!cancelled)
          setGroupPhase({
            kind: "quoted",
            amount: q.data.total,
            discount: q.data.discountTotal,
            currency: q.data.currency,
          });
      })
      .catch((e) => {
        if (!cancelled)
          setGroupPhase({
            kind: "error",
            message: getErrorMessage(e, "Could not price the combined bill"),
          });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    billMode,
    pending.map((p) => p._id).join(","),
    selectedItemId,
    facilityId,
  ]);

  /**
   * Creates the consultation-fee invoice, records the cash payment, and — when the current staff
   * member can collect payments — confirms it immediately so one click settles the patient instead
   * of two. Shared by the single-patient button, "Pay all with cash", and the error-state retry
   * below so all three go through the exact same two-step cash safeguard (record → confirm).
   */
  const settlePatientCash = async (p: GatePatient) => {
    const inv = await dispatch(
      createInvoice({
        facilityId,
        issue: true,
        cart: {
          lines: [{ itemId: selectedItemId, quantity: 1 }],
          patientId: p._id,
        },
      }),
    ).unwrap();
    const cash = await dispatch(
      payInvoiceCash({
        facilityId,
        invoiceId: inv.data._id,
        amount: inv.data.balance,
      }),
    ).unwrap();
    if (canCollect) {
      await dispatch(
        confirmCashPayment({
          facilityId,
          transactionId: cash.data.transactionId,
        }),
      ).unwrap();
      setPhases((s) => ({
        ...s,
        [p._id]: { kind: "cleared", reason: "just_paid" },
      }));
    } else {
      setPhases((s) => ({
        ...s,
        [p._id]: {
          kind: "cash_pending",
          transactionId: cash.data.transactionId,
          amount: cash.data.amount,
          currency: cash.data.currency,
        },
      }));
    }
  };

  const payCash = async (p: GatePatient) => {
    const ph = phases[p._id];
    if (ph?.kind !== "needs_payment" || !selectedItemId) return;
    setBusyId(p._id);
    try {
      await settlePatientCash(p);
    } catch (e) {
      setPhases((s) => ({
        ...s,
        [p._id]: {
          kind: "error",
          message: getErrorMessage(e, "Could not create the bill"),
        },
      }));
    } finally {
      setBusyId(null);
    }
  };

  /**
   * Same as `payCash`, but callable from the error card too (where the phase is "error", not
   * "needs_payment") — lets staff fix whatever caused the failure (e.g. type in a missing email —
   * not that cash needs one, but this keeps the retry affordances consistent) and retry in one
   * click instead of first forcing a re-check back to "needs_payment".
   */
  const retryCashFromError = async (p: GatePatient) => {
    if (!selectedItemId) return;
    setBusyId(p._id);
    try {
      await settlePatientCash(p);
    } catch (e) {
      setPhases((s) => ({
        ...s,
        [p._id]: {
          kind: "error",
          message: getErrorMessage(e, "Could not create the bill"),
        },
      }));
    } finally {
      setBusyId(null);
    }
  };

  const confirmCash = async (p: GatePatient) => {
    const ph = phases[p._id];
    if (ph?.kind !== "cash_pending") return;
    setBusyId(p._id);
    try {
      await dispatch(
        confirmCashPayment({ facilityId, transactionId: ph.transactionId }),
      ).unwrap();
      setPhases((s) => ({
        ...s,
        [p._id]: { kind: "cleared", reason: "just_paid" },
      }));
    } catch (e) {
      setPhases((s) => ({
        ...s,
        [p._id]: {
          kind: "error",
          message: getErrorMessage(e, "Could not confirm the cash payment"),
        },
      }));
    } finally {
      setBusyId(null);
    }
  };

  /**
   * "Pay all" — settles every patient still needing payment, one after another (sequential, not
   * parallel, so the ledger writes for each patient's invoice never race each other), stopping to
   * show whichever error if one patient's bill fails rather than silently skipping them.
   */
  const payAll = async () => {
    if (!pending.length || !selectedItemId) return;
    setBulkBusy("cash");
    for (const p of pending) {
      setBusyId(p._id);
      try {
        await settlePatientCash(p);
      } catch (e) {
        setPhases((s) => ({
          ...s,
          [p._id]: {
            kind: "error",
            message: getErrorMessage(e, "Could not create the bill"),
          },
        }));
      }
    }
    setBusyId(null);
    setBulkBusy(null);
  };

  /**
   * Creates the invoice, starts the Paystack payment, and opens it in a new tab. Returns the
   * checkout URL too — a loop of these across several patients will usually have every tab after
   * the first blocked as a popup (browsers only allow one `window.open` per direct user gesture),
   * so the UI shows a manual "Open checkout" link for any patient whose tab didn't open.
   */
  const settlePatientOnline = async (p: GatePatient) => {
    const email = emailFor(p);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      throw new Error(
        `${p.firstName || "This patient"} needs an email address for the Paystack receipt`,
      );
    }
    const inv = await dispatch(
      createInvoice({
        facilityId,
        issue: true,
        cart: {
          lines: [{ itemId: selectedItemId, quantity: 1 }],
          patientId: p._id,
        },
      }),
    ).unwrap();
    const online = await dispatch(
      payInvoiceOnline({
        facilityId,
        invoiceId: inv.data._id,
        amount: inv.data.balance,
        email,
      }),
    ).unwrap();
    const win = window.open(
      online.data.authorizationUrl,
      "_blank",
      "noopener,noreferrer",
    );
    setPhases((s) => ({
      ...s,
      [p._id]: {
        kind: "online_pending",
        invoiceId: inv.data._id,
        authorizationUrl: win ? undefined : online.data.authorizationUrl,
      },
    }));
  };

  const payOnline = async (p: GatePatient) => {
    const ph = phases[p._id];
    if (ph?.kind !== "needs_payment" || !selectedItemId) return;
    setBusyId(p._id);
    try {
      await settlePatientOnline(p);
    } catch (e) {
      setPhases((s) => ({
        ...s,
        [p._id]: {
          kind: "error",
          message: getErrorMessage(e, "Could not start the online payment"),
        },
      }));
    } finally {
      setBusyId(null);
    }
  };

  /**
   * Same as `payOnline`, but callable from the error card (phase is "error", not "needs_payment")
   * so that after typing in a missing email there, staff can retry the SAME online payment in one
   * click instead of first forcing a round-trip back through "needs_payment".
   */
  const retryOnlineFromError = async (p: GatePatient) => {
    if (!selectedItemId) return;
    setBusyId(p._id);
    try {
      await settlePatientOnline(p);
    } catch (e) {
      setPhases((s) => ({
        ...s,
        [p._id]: {
          kind: "error",
          message: getErrorMessage(e, "Could not start the online payment"),
        },
      }));
    } finally {
      setBusyId(null);
    }
  };

  const payAllOnline = async () => {
    if (!pending.length || !selectedItemId) return;
    setBulkBusy("online");
    for (const p of pending) {
      setBusyId(p._id);
      try {
        await settlePatientOnline(p);
      } catch (e) {
        setPhases((s) => ({
          ...s,
          [p._id]: {
            kind: "error",
            message: getErrorMessage(e, "Could not start the online payment"),
          },
        }));
      }
    }
    setBusyId(null);
    setBulkBusy(null);
  };

  const recheckOnline = async (p: GatePatient) => {
    const ph = phases[p._id];
    if (ph?.kind !== "online_pending") return;
    setBusyId(p._id);
    try {
      await dispatch(
        reconcileInvoice({ facilityId, invoiceId: ph.invoiceId }),
      ).unwrap();
      await checkPatient(p);
    } finally {
      setBusyId(null);
    }
  };

  /** Once the combined bill is paid, re-check every involved patient so each one's own card
   * reflects the real server state (each line is its own independent credit — see credit.service.ts). */
  const refreshGroup = async (ids: string[]) => {
    for (const id of ids) {
      const p = patients.find((x) => x._id === id);
      if (p) await checkPatient(p);
    }
  };

  const settleGroupCash = async () => {
    if (pending.length < 2 || !selectedItemId) return;
    const involved = pending.map((p) => p._id);
    setGroupInvolvedIds(involved);
    setGroupBusy(true);
    try {
      const inv = await dispatch(
        createInvoice({
          facilityId,
          issue: true,
          cart: { lines: groupCartLines() },
        }),
      ).unwrap();
      const cash = await dispatch(
        payInvoiceCash({
          facilityId,
          invoiceId: inv.data._id,
          amount: inv.data.balance,
        }),
      ).unwrap();
      if (canCollect) {
        await dispatch(
          confirmCashPayment({
            facilityId,
            transactionId: cash.data.transactionId,
          }),
        ).unwrap();
        setGroupPhase({ kind: "idle" });
        await refreshGroup(involved);
      } else {
        setGroupPhase({
          kind: "cash_pending",
          transactionId: cash.data.transactionId,
          amount: cash.data.amount,
          currency: cash.data.currency,
        });
      }
    } catch (e) {
      setGroupPhase({
        kind: "error",
        message: getErrorMessage(e, "Could not create the combined bill"),
      });
    } finally {
      setGroupBusy(false);
    }
  };

  const confirmGroupCash = async () => {
    if (groupPhase.kind !== "cash_pending") return;
    setGroupBusy(true);
    try {
      await dispatch(
        confirmCashPayment({
          facilityId,
          transactionId: groupPhase.transactionId,
        }),
      ).unwrap();
      setGroupPhase({ kind: "idle" });
      await refreshGroup(groupInvolvedIds);
    } catch (e) {
      setGroupPhase({
        kind: "error",
        message: getErrorMessage(e, "Could not confirm the cash payment"),
      });
    } finally {
      setGroupBusy(false);
    }
  };

  const settleGroupOnline = async () => {
    if (pending.length < 2 || !selectedItemId) return;
    const email = (
      groupEmail ||
      pending.map(emailFor).find(Boolean) ||
      ""
    ).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      setGroupPhase({
        kind: "error",
        message: "Enter an email address to send the combined receipt to",
      });
      return;
    }
    const involved = pending.map((p) => p._id);
    setGroupInvolvedIds(involved);
    setGroupBusy(true);
    try {
      const inv = await dispatch(
        createInvoice({
          facilityId,
          issue: true,
          cart: { lines: groupCartLines() },
        }),
      ).unwrap();
      const online = await dispatch(
        payInvoiceOnline({
          facilityId,
          invoiceId: inv.data._id,
          amount: inv.data.balance,
          email,
        }),
      ).unwrap();
      const win = window.open(
        online.data.authorizationUrl,
        "_blank",
        "noopener,noreferrer",
      );
      setGroupPhase({
        kind: "online_pending",
        invoiceId: inv.data._id,
        authorizationUrl: win ? undefined : online.data.authorizationUrl,
      });
    } catch (e) {
      setGroupPhase({
        kind: "error",
        message: getErrorMessage(e, "Could not start the online payment"),
      });
    } finally {
      setGroupBusy(false);
    }
  };

  const recheckGroupOnline = async () => {
    if (groupPhase.kind !== "online_pending") return;
    setGroupBusy(true);
    try {
      await dispatch(
        reconcileInvoice({ facilityId, invoiceId: groupPhase.invoiceId }),
      ).unwrap();
      await refreshGroup(groupInvolvedIds);
      const stillPending = groupInvolvedIds.some(
        (id) => phases[id]?.kind === "needs_payment",
      );
      if (!stillPending) setGroupPhase({ kind: "idle" });
    } finally {
      setGroupBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Consultation payment"
      onClose={onClose}
      ui={ui}
      maxWidth="max-w-2xl"
      z={70}
    >
      <div className="space-y-3.5 sm:space-y-4 min-w-0">
        <p className="text-xs opacity-70 leading-relaxed">
          Each selected patient needs a cleared consultation fee (or an existing
          credit from a recent payment) before you can continue to add vitals
          and create the consultation.
        </p>

        {consultationItems.length > 1 && (
          <div className="min-w-0">
            <CustomDropdown
              label="Consultation type"
              value={selectedItemId}
              onChange={setSelectedItemId}
              options={consultationItems.map((i) => ({
                label: `${i.name} (${money(i.unitPrice)})`,
                value: i.itemId,
              }))}
            />
          </div>
        )}

        {pending.length > 1 && (
          <div
            className="space-y-2.5 rounded-2xl border p-3.5 sm:px-4 sm:py-3 min-w-0"
            style={{ backgroundColor: ui.inner, borderColor: ui.border }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0">
              <p className="text-xs opacity-75 min-w-0 flex-1 leading-relaxed">
                {pending.length} patients still need payment.
              </p>
              <div
                className="flex items-center gap-1 rounded-xl border p-0.5 shrink-0 self-start sm:self-auto"
                style={{ borderColor: ui.border }}
              >
                <button
                  type="button"
                  onClick={() => setBillMode("separate")}
                  className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap"
                  style={
                    billMode === "separate"
                      ? { backgroundColor: PRIMARY_COLOR, color: "#fff" }
                      : { opacity: 0.6 }
                  }
                >
                  Separate invoices
                </button>
                <button
                  type="button"
                  onClick={() => setBillMode("combined")}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap"
                  style={
                    billMode === "combined"
                      ? { backgroundColor: PRIMARY_COLOR, color: "#fff" }
                      : { opacity: 0.6 }
                  }
                >
                  <Users size={12} className="shrink-0" /> One combined receipt
                </button>
              </div>
            </div>

            {billMode === "separate" ? (
              <>
                <p className="text-[11px] opacity-60 leading-relaxed">
                  Each patient gets their own invoice.
                  {!canCollect &&
                    " Cash will be recorded as pending — a billing-collect staff member must confirm it."}{" "}
                  Each patient needs their own tab for Paystack — only the first
                  opens automatically; the rest get an &quot;Open checkout&quot;
                  link.
                </p>
                <div className="flex flex-col xs:flex-row sm:flex-row items-stretch sm:items-center gap-2">
                  <GhostButton
                    icon={Banknote}
                    disabled={!!bulkBusy || !selectedItemId}
                    onClick={payAll}
                  >
                    {bulkBusy === "cash" ? "Paying…" : "Pay all with cash"}
                  </GhostButton>
                  <PrimaryButton
                    icon={CreditCard}
                    disabled={!!bulkBusy || !selectedItemId}
                    onClick={payAllOnline}
                  >
                    {bulkBusy === "online" ? "Starting…" : "Pay all online"}
                  </PrimaryButton>
                </div>
              </>
            ) : (
              <div className="space-y-2 min-w-0">
                <p className="text-[11px] opacity-60 leading-relaxed">
                  One shared receipt for all {pending.length} patients — good
                  for family or friends paying together under one bill.
                </p>
                <p className="text-xs opacity-80 break-words">
                  {pending
                    .map(
                      (p) =>
                        `${p.firstName || ""} ${p.lastName || ""}`.trim() ||
                        "Patient",
                    )
                    .join(", ")}
                </p>

                {groupPhase.kind === "quoting" && (
                  <span className="inline-flex items-center gap-1 text-[11px] opacity-60">
                    <Loader2 size={12} className="animate-spin shrink-0" />{" "}
                    Pricing the combined bill…
                  </span>
                )}

                {groupPhase.kind === "quoted" && (
                  <div className="space-y-2.5 min-w-0">
                    <p className="text-xs opacity-75 break-words">
                      <span className="font-semibold tabular-nums">
                        {money(groupPhase.amount, groupPhase.currency)}
                      </span>{" "}
                      due for the whole group
                      {groupPhase.discount > 0 && (
                        <span className="opacity-60">
                          {" "}
                          (discount of{" "}
                          {money(groupPhase.discount, groupPhase.currency)}{" "}
                          applied)
                        </span>
                      )}
                    </p>
                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 min-w-0">
                      <PrimaryButton
                        icon={Banknote}
                        disabled={groupBusy}
                        onClick={settleGroupCash}
                      >
                        {groupBusy ? "Working…" : "Record cash payment"}
                      </PrimaryButton>
                      <div className="flex flex-col xs:flex-row sm:flex-row items-stretch xs:items-center gap-1.5 flex-1 min-w-0">
                        <input
                          type="email"
                          value={groupEmail}
                          onChange={(e) => setGroupEmail(e.target.value)}
                          placeholder="email for receipt"
                          className="w-full sm:w-44 md:w-48 flex-1 min-w-0 rounded-xl border px-3 py-2 text-xs outline-none"
                          style={{
                            backgroundColor: ui.card,
                            borderColor: ui.border,
                            color: ui.text,
                          }}
                        />
                        <GhostButton
                          icon={CreditCard}
                          disabled={groupBusy}
                          onClick={settleGroupOnline}
                        >
                          Pay online
                        </GhostButton>
                      </div>
                    </div>
                  </div>
                )}

                {groupPhase.kind === "cash_pending" && (
                  <div className="space-y-2 min-w-0">
                    <Alert tone="info">
                      {money(groupPhase.amount, groupPhase.currency)} recorded
                      as pending cash for the whole group. Confirm only once the
                      money is physically in hand.
                    </Alert>
                    {canCollect ? (
                      <div className="flex flex-wrap">
                        <PrimaryButton
                          icon={CheckCircle2}
                          disabled={groupBusy}
                          onClick={confirmGroupCash}
                        >
                          {groupBusy
                            ? "Working…"
                            : "Cash received — unlock all"}
                        </PrimaryButton>
                      </div>
                    ) : (
                      <p className="text-[11px] opacity-65">
                        You don&apos;t have permission to confirm cash — ask a
                        billing-collect staff member.
                      </p>
                    )}
                  </div>
                )}

                {groupPhase.kind === "online_pending" && (
                  <div className="space-y-2 min-w-0">
                    {groupPhase.authorizationUrl ? (
                      <Alert tone="warning">
                        The checkout tab was blocked by the browser — open it
                        manually below.
                      </Alert>
                    ) : (
                      <Alert tone="info">
                        Complete the Paystack payment in the tab that opened,
                        then check status here.
                      </Alert>
                    )}
                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
                      {groupPhase.authorizationUrl && (
                        <a
                          href={groupPhase.authorizationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl px-4 py-2.5 text-xs font-semibold transition-all hover:opacity-80"
                          style={{ backgroundColor: ui.card, color: ui.text }}
                        >
                          <CreditCard size={13} /> Open checkout
                        </a>
                      )}
                      <GhostButton
                        icon={RefreshCw}
                        disabled={groupBusy}
                        onClick={recheckGroupOnline}
                      >
                        {groupBusy ? "Checking…" : "I've paid — check status"}
                      </GhostButton>
                    </div>
                  </div>
                )}

                {groupPhase.kind === "error" && (
                  <div className="space-y-2 min-w-0">
                    <Alert tone="danger">{groupPhase.message}</Alert>
                    <div className="flex flex-wrap">
                      <GhostButton
                        icon={RefreshCw}
                        onClick={() => setGroupPhase({ kind: "idle" })}
                      >
                        Dismiss
                      </GhostButton>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="space-y-2.5 max-h-[62vh] sm:max-h-[68vh] overflow-y-auto pr-0.5 min-w-0">
          {patients.map((p) => {
            const ph = phases[p._id] || { kind: "checking" as const };
            const name =
              `${p.firstName || ""} ${p.lastName || ""}`.trim() || "Patient";
            const busy = busyId === p._id || !!bulkBusy;
            const currentEmail = emailFor(p);
            const hasKnownEmail = Boolean(currentEmail);
            const hasSavedEmail = Boolean(
              serverEmails[p._id]?.trim() || p.email?.trim(),
            );

            return (
              <div
                key={p._id}
                className="rounded-2xl border p-3 sm:p-3.5 space-y-2.5 min-w-0"
                style={{ backgroundColor: ui.card, borderColor: ui.border }}
              >
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-semibold truncate">
                      {name}
                    </p>
                    {p.mrn && (
                      <p className="text-[11px] opacity-55 font-mono truncate">
                        MRN {p.mrn}
                      </p>
                    )}
                    {hasSavedEmail && (
                      <p className="text-[11px] opacity-55 truncate">
                        {p.email}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0">
                    <StatusBadge phase={ph} />
                  </div>
                </div>

                {ph.kind === "needs_payment" && (
                  <div className="space-y-2.5 min-w-0">
                    <p className="text-xs opacity-75 break-words">
                      <span className="font-semibold tabular-nums">
                        {money(ph.amount, ph.currency)}
                      </span>{" "}
                      due
                      {ph.discount > 0 && (
                        <span className="opacity-60">
                          {" "}
                          (discount of {money(ph.discount, ph.currency)}{" "}
                          applied)
                        </span>
                      )}
                    </p>
                    {billMode === "combined" && pending.length > 1 ? (
                      <p className="inline-flex items-center gap-1 text-[11px] opacity-60">
                        <Users size={12} className="shrink-0" /> Included in the
                        combined bill above
                      </p>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 min-w-0">
                        <PrimaryButton
                          icon={Banknote}
                          disabled={busy}
                          onClick={() => payCash(p)}
                        >
                          {busy ? "Working…" : "Record cash payment"}
                        </PrimaryButton>
                        <div className="flex flex-col xs:flex-row sm:flex-row items-stretch xs:items-center gap-1.5 flex-1 min-w-0">
                          <input
                            type="email"
                            value={currentEmail}
                            onChange={(e) =>
                              setEmailDrafts((s) => ({
                                ...s,
                                [p._id]: e.target.value,
                              }))
                            }
                            placeholder={
                              hasSavedEmail
                                ? "email for receipt"
                                : "enter email for receipt"
                            }
                            className="w-full sm:w-44 md:w-48 flex-1 min-w-0 rounded-xl border px-3 py-2 text-xs outline-none"
                            style={{
                              backgroundColor: ui.inner,
                              borderColor: ui.border,
                              color: ui.text,
                            }}
                          />
                          <GhostButton
                            icon={CreditCard}
                            disabled={busy}
                            onClick={() => payOnline(p)}
                          >
                            Pay online
                          </GhostButton>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {ph.kind === "cash_pending" && (
                  <div className="space-y-2 min-w-0">
                    <Alert tone="info">
                      {money(ph.amount, ph.currency)} recorded as pending cash.
                      Confirm only once the money is physically in hand.
                    </Alert>
                    {canCollect ? (
                      <div className="flex flex-wrap">
                        <PrimaryButton
                          icon={CheckCircle2}
                          disabled={busy}
                          onClick={() => confirmCash(p)}
                        >
                          {busy ? "Working…" : "Cash received — unlock"}
                        </PrimaryButton>
                      </div>
                    ) : (
                      <p className="text-[11px] opacity-65">
                        You don&apos;t have permission to confirm cash — ask a
                        billing-collect staff member.
                      </p>
                    )}
                  </div>
                )}

                {ph.kind === "online_pending" && (
                  <div className="space-y-2 min-w-0">
                    {ph.authorizationUrl ? (
                      <Alert tone="warning">
                        The checkout tab was blocked by the browser — open it
                        manually below.
                      </Alert>
                    ) : (
                      <Alert tone="info">
                        Complete the Paystack payment in the tab that opened,
                        then check status here.
                      </Alert>
                    )}
                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
                      {ph.authorizationUrl && (
                        <a
                          href={ph.authorizationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl px-4 py-2.5 text-xs font-semibold transition-all hover:opacity-80"
                          style={{ backgroundColor: ui.inner, color: ui.text }}
                        >
                          <CreditCard size={13} /> Open checkout
                        </a>
                      )}
                      <GhostButton
                        icon={RefreshCw}
                        disabled={busy}
                        onClick={() => recheckOnline(p)}
                      >
                        {busy ? "Checking…" : "I've paid — check status"}
                      </GhostButton>
                    </div>
                  </div>
                )}

                {ph.kind === "no_item" && (
                  <Alert tone="warning">
                    No active &quot;consultation&quot; price is set up in Pay
                    Point&apos;s price catalog — proceeding without a charge.
                  </Alert>
                )}

                {ph.kind === "error" && (
                  <div className="space-y-2.5 min-w-0">
                    <Alert tone="danger">{ph.message}</Alert>
                    <input
                      type="email"
                      value={currentEmail}
                      onChange={(e) =>
                        setEmailDrafts((s) => ({
                          ...s,
                          [p._id]: e.target.value,
                        }))
                      }
                      placeholder="enter email for receipt"
                      className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                      style={{
                        backgroundColor: ui.inner,
                        borderColor: ui.border,
                        color: ui.text,
                      }}
                    />
                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 min-w-0">
                      <GhostButton
                        icon={RefreshCw}
                        disabled={busy}
                        onClick={() => checkPatient(p)}
                      >
                        {busy ? "Checking…" : "Check again"}
                      </GhostButton>
                      <GhostButton
                        icon={Banknote}
                        disabled={busy || !selectedItemId}
                        onClick={() => retryCashFromError(p)}
                      >
                        {busy ? "Working…" : "Record cash payment"}
                      </GhostButton>
                      <PrimaryButton
                        icon={CreditCard}
                        disabled={busy || !selectedItemId}
                        onClick={() => retryOnlineFromError(p)}
                      >
                        {busy ? "Working…" : "Pay online"}
                      </PrimaryButton>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div
          className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2 border-t"
          style={{ borderColor: ui.border }}
        >
          <GhostButton onClick={onClose} disabled={!!bulkBusy}>
            Cancel
          </GhostButton>
          <PrimaryButton
            icon={ShieldCheck}
            disabled={!allCleared || !!bulkBusy}
            onClick={onAllCleared}
          >
            {allCleared ? "Continue" : "Waiting for payment…"}
          </PrimaryButton>
        </div>
      </div>
    </Modal>
  );
}

function StatusBadge({ phase }: { phase: Phase }) {
  if (phase.kind === "checking")
    return (
      <span className="inline-flex items-center gap-1 text-[11px] opacity-60 whitespace-nowrap">
        <Loader2 size={12} className="animate-spin shrink-0" /> Checking…
      </span>
    );
  if (phase.kind === "cleared")
    return (
      <span
        className="inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap"
        style={{ color: "#16a34a" }}
      >
        <CheckCircle2 size={13} className="shrink-0" /> Cleared
      </span>
    );
  if (phase.kind === "no_item")
    return (
      <span
        className="inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap"
        style={{ color: "#16a34a" }}
      >
        <CheckCircle2 size={13} className="shrink-0" /> Cleared
      </span>
    );
  if (phase.kind === "needs_payment")
    return (
      <span
        className="inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap"
        style={{ color: "#d97706" }}
      >
        <Wallet size={13} className="shrink-0" /> Payment required
      </span>
    );
  if (phase.kind === "cash_pending" || phase.kind === "online_pending")
    return (
      <span
        className="inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap"
        style={{ color: "#d97706" }}
      >
        <Loader2 size={12} className="animate-spin shrink-0" /> Pending
      </span>
    );
  return (
    <span
      className="inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap"
      style={{ color: "#dc2626" }}
    >
      <AlertTriangle size={13} className="shrink-0" /> Error
    </span>
  );
}
