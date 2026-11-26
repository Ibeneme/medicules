"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, QrCode, RefreshCw, XCircle } from "lucide-react";
import { createPayLink, revokePayLink, type PayLink } from "@/api/slices";
import { useBilling } from "@/hooks/useBilling";
import { Alert, GhostButton, PrimaryButton, fmtDateTime, useBillingUI } from "@/components/dashboard/billing/BillingUI";
import { Modal } from "@/components/ui/items";

/**
 * "Share payment link" — lets a cashier hand a patient (or their phone) a no-login link to pay this
 * invoice themselves: `${APP_URL}/pay/:token`. Rendered as a QR code so it can be shown on a screen
 * or printed at the bedside/front desk, with the raw URL underneath for copy/paste or SMS.
 *
 * The QR code is generated entirely client-side (the `qrcode` package draws straight to a data URL) —
 * the token never leaves the browser via a third-party QR API.
 */
export default function PayLinkPanel({ invoiceId, payable }: { invoiceId: string; payable: boolean }) {
  const { facilityId, act, billing } = useBilling();
  const { saving } = billing;
  const { ui } = useBillingUI();
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState<PayLink | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const generation = useRef(0);

  useEffect(() => {
    if (!link) return setQr(null);
    const gen = ++generation.current;
    QRCode.toDataURL(link.url, { width: 280, margin: 1 })
      .then((dataUrl: any) => {
        if (generation.current === gen) setQr(dataUrl);
      })
      .catch(() => {
        if (generation.current === gen) setQr(null);
      });
  }, [link]);

  const create = async () => {
    const result = await act<PayLink>(createPayLink({ facilityId, invoiceId }));
    if (result) {
      setLink(result);
      setRevoked(false);
      setCopied(false);
    }
  };

  const launch = () => {
    setOpen(true);
    if (!link) create();
  };

  const revoke = async () => {
    const ok = await act(revokePayLink({ facilityId, invoiceId }), "Payment link revoked");
    if (ok) {
      setLink(null);
      setQr(null);
      setRevoked(true);
    }
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard may be blocked (older browsers, non-HTTPS) — the URL is still shown to copy by hand */
    }
  };

  if (!payable) return null;

  return (
    <>
      <GhostButton icon={QrCode} onClick={launch}>Share payment link</GhostButton>
      <Modal open={open} title="Scan to pay" onClose={() => setOpen(false)} ui={ui} maxWidth="max-w-sm">
        <div className="space-y-4">
          <p className="text-xs opacity-60">
            Anyone who scans this — no login, no app — can pay the full outstanding balance on this invoice directly
            with Paystack.
          </p>

          {revoked && !link && <Alert tone="info">That link no longer works. Generate a new one when the patient is ready to pay.</Alert>}

          {link ? (
            <>
              <div className="flex justify-center">
                <div className="rounded-2xl p-3" style={{ backgroundColor: "#ffffff" }}>
                  {qr ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={qr} alt="Scan this QR code to pay" width={220} height={220} />
                  ) : (
                    <div className="flex h-[220px] w-[220px] items-center justify-center text-xs text-black/40">Rendering…</div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-[11px]" style={{ backgroundColor: ui.inner }}>
                <span className="truncate font-mono flex-1" title={link.url}>{link.url}</span>
                <button type="button" onClick={copy} className="shrink-0 opacity-70 hover:opacity-100" aria-label="Copy link">
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </div>

              <p className="text-center text-[11px] opacity-50">Expires {fmtDateTime(link.expiresAt)}</p>

              <div className="flex justify-center gap-2 pt-1">
                <GhostButton icon={RefreshCw} onClick={create} disabled={saving}>New link</GhostButton>
                <GhostButton icon={XCircle} danger onClick={revoke} disabled={saving}>Revoke</GhostButton>
              </div>
            </>
          ) : (
            <div className="space-y-3 py-6 text-center">
              <p className="text-xs opacity-60">{saving ? "Creating the link…" : "Could not create a link."}</p>
              {!saving && <PrimaryButton onClick={create}>Try again</PrimaryButton>}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
