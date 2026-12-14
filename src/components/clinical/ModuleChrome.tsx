"use client";

import { Search } from "lucide-react";
import { useTheme } from "@/contexts/theme-context";

/* Shared header + tab strip for the simplified clinical modules. */

export function Header({ title, subtitle, q, setQ, placeholder }: { title: string; subtitle: string; q: string; setQ: (v: string) => void; placeholder: string }) {
  const { colors } = useTheme();
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-lg font-semibold sm:text-xl">{title}</h1>
        <p className="text-sm opacity-60">{subtitle}</p>
      </div>
      <label className="relative w-full sm:max-w-xs">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="w-full rounded-full border bg-transparent py-2.5 pl-9 pr-3 text-sm outline-none" style={{ borderColor: colors.border }} />
      </label>
    </div>
  );
}

export function Tabs({ tabs, value, onChange, primaryColor, border }: { tabs: { key: string; label: string }[]; value: string; onChange: (v: string) => void; primaryColor: string; border: string }) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {tabs.map((t) => (
        <button key={t.key} onClick={() => onChange(t.key)} className="rounded-full border px-3.5 py-1.5 text-sm font-medium" style={value === t.key ? { background: primaryColor, borderColor: primaryColor, color: "#fff" } : { borderColor: border }}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
