"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import api from "@/api/services";
import { useTheme } from "@/contexts/theme-context";

/* Small shared bits for the HMO screens. */

export const naira = (n?: number) => `₦${Math.round(n ?? 0).toLocaleString()}`;
export const fmtDate = (d?: string) => (d ? new Date(d).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" }) : "—");
export const pname = (p?: { firstName?: string; lastName?: string; mrn?: string }) => (p ? `${p.firstName ?? ""} ${p.lastName ?? ""}`.trim() : "—");

export type Payer = {
  _id: string;
  name: string;
  code?: string;
  type: string;
  phone?: string;
  email?: string;
  claimsEmail?: string;
  portalUrl?: string;
  coveragePercent: number;
  copayPercent: number;
  paRequiredAbove: number;
  paymentTermsDays: number;
  isActive: boolean;
  enrollees?: number;
  openClaims?: number;
  outstanding?: number;
};

export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const { colors } = useTheme();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-[30px] p-5 shadow-[0_20px_60px_rgba(0,0,0,.18)] sm:max-w-lg sm:rounded-[30px] sm:p-6" style={{ background: colors.bg, color: colors.text }} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full bg-neutral-500/10 hover:bg-neutral-500/20"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-neutral-500">{label}</span>
      {children}
    </label>
  );
}

export function useInputClass() {
  const { colors } = useTheme();
  return { className: "w-full rounded-2xl border bg-transparent px-3.5 py-2.5 text-sm outline-none placeholder:text-neutral-400 focus:ring-2 focus:ring-neutral-400/30", style: { borderColor: colors.border } };
}

export function Badge({ tone, children }: { tone: "blue" | "green" | "amber" | "red" | "grey" | "indigo"; children: React.ReactNode }) {
  const t = {
    blue: "bg-blue-500/15 text-blue-600",
    green: "bg-green-500/15 text-green-600",
    amber: "bg-amber-500/15 text-amber-600",
    red: "bg-red-500/15 text-red-600",
    grey: "bg-neutral-500/15 text-neutral-500",
    indigo: "bg-indigo-500/15 text-indigo-600",
  }[tone];
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${t}`}>{children}</span>;
}

/** Patient picker that searches the clinic's patients. */
export function PatientPicker({ facilityId, value, onChange }: { facilityId: string; value: { _id: string; label: string } | null; onChange: (p: { _id: string; label: string } | null) => void }) {
  const inp = useInputClass();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    if (value || q.trim().length < 2) return setRows([]);
    const h = setTimeout(() => {
      api.get(`/companies/${facilityId}/patients`, { params: { search: q.trim(), limit: 8 } }).then((r) => setRows(r.data.data ?? [])).catch(() => setRows([]));
    }, 250);
    return () => clearTimeout(h);
  }, [q, facilityId, value]);
  if (value)
    return (
      <div className="flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm" style={inp.style}>
        <span>{value.label}</span>
        <button className="text-xs font-semibold opacity-70" onClick={() => onChange(null)}>Change</button>
      </div>
    );
  return (
    <div className="relative">
      <input {...inp} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search patient by name or MRN, e.g., Ngozi" />
      {rows.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border bg-white text-sm text-neutral-900 shadow-lg dark:bg-neutral-900 dark:text-white" style={inp.style}>
          {rows.map((p) => (
            <li key={p._id}>
              <button className="w-full px-3 py-2 text-left hover:bg-neutral-500/10" onClick={() => onChange({ _id: p._id, label: `${pname(p)} · ${p.mrn}` })}>
                {pname(p)} <span className="opacity-60">· {p.mrn}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Round initials avatar, coloured per name (used for HMOs and patients). */
const AV = ["#eef2ff:#4f46e5", "#ecfdf5:#059669", "#fff7ed:#ea580c", "#fdf2f8:#db2777", "#f0f9ff:#0284c7", "#fefce8:#ca8a04"];
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0;
  const [bg, fg] = AV[Math.abs(h) % AV.length].split(":");
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <span className="grid shrink-0 place-items-center rounded-full text-xs font-semibold" style={{ width: size, height: size, background: bg, color: fg }}>
      {ini || "?"}
    </span>
  );
}
