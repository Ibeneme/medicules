"use client";

import { AlertTriangle, CheckCircle2, Circle, ShieldCheck } from "lucide-react";
import { useTheme } from "@/contexts/theme-context";
import { ToggleSwitch } from "@/components/ui/items";

/**
 * Sign-off compliance for a consultation.
 * - "required" checks block "Complete & close" (the API enforces the same list).
 * - "advisory" checks warn but never block (e.g. results still pending).
 * - Facility policies come from Workspace → Compliance rules (mandatory, active,
 *   clinical-safety / documentation). The doctor ticks each one; acknowledgements
 *   are stored on the consultation.
 */

export type CheckItem = { key: string; label: string; ok: boolean; hint?: string; level: "required" | "advisory" };
export type PolicyItem = { id: string; code: string; title: string; requirement?: string };

export function ComplianceChecklist({
  checks,
  allergiesReviewed,
  onAllergiesReviewed,
  allergySummary,
  policies,
  acknowledged,
  onToggle,
}: {
  checks: CheckItem[];
  allergiesReviewed: boolean;
  onAllergiesReviewed: (v: boolean) => void;
  allergySummary: string;
  policies: PolicyItem[];
  acknowledged: Set<string>;
  onToggle: (id: string) => void;
}) {
  const { colors, primaryColor } = useTheme();
  const required = checks.filter((c) => c.level === "required");
  const done = required.filter((c) => c.ok).length + (allergiesReviewed ? 1 : 0) + policies.filter((p) => acknowledged.has(p.id)).length;
  const total = required.length + 1 + policies.length;
  const pct = Math.round((done / Math.max(1, total)) * 100);
  const advisories = checks.filter((c) => c.level === "advisory" && !c.ok);

  return (
    <div className="mt-5 rounded-xl border p-3 sm:p-4" style={{ borderColor: colors.border }}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck size={16} style={{ color: primaryColor }} /> Sign-off checklist
        </span>
        <span className="text-xs font-medium" style={{ color: pct === 100 ? primaryColor : "#d97706" }}>
          {done}/{total} complete
        </span>
      </div>
      <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-neutral-500/15">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: pct === 100 ? primaryColor : "#d97706" }} />
      </div>

      <ul className="grid gap-1.5 text-sm sm:grid-cols-2">
        {required.map((c) => (
          <li key={c.key} className="flex items-start gap-2">
            {c.ok ? (
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" style={{ color: primaryColor }} />
            ) : (
              <Circle size={16} className="mt-0.5 shrink-0 opacity-40" />
            )}
            <span className={c.ok ? "" : "opacity-70"}>
              {c.label}
              {!c.ok && c.hint ? <span className="block text-xs opacity-60">{c.hint}</span> : null}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex items-start justify-between gap-3 rounded-lg bg-neutral-500/5 p-2.5">
        <div className="text-sm">
          <div className="font-medium">Allergies confirmed with the patient</div>
          <div className="text-xs opacity-60">{allergySummary}</div>
        </div>
        <ToggleSwitch checked={allergiesReviewed} onChange={onAllergiesReviewed} />
      </div>

      {policies.length > 0 && (
        <div className="mt-3">
          <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide opacity-60">Hospital policies</div>
          <ul className="space-y-1.5">
            {policies.map((p) => (
              <li key={p.id}>
                <label className="flex cursor-pointer items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={acknowledged.has(p.id)} onChange={() => onToggle(p.id)} />
                  <span>
                    <span className="font-medium">{p.title}</span> <span className="text-xs opacity-50">{p.code}</span>
                    {p.requirement ? <span className="block text-xs opacity-60">{p.requirement}</span> : null}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

      {advisories.length > 0 && (
        <ul className="mt-3 space-y-1">
          {advisories.map((a) => (
            <li key={a.key} className="flex items-start gap-1.5 text-xs text-amber-600">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {a.label}
              {a.hint ? ` — ${a.hint}` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
