"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { AlertTriangle, Moon, ShieldCheck, Sun, X } from "lucide-react";
import { useTheme } from "@/contexts/theme-context";
import { DEFAULT_PRIMARY_COLOR } from "@/constants/colors";

/**
 * Shared look-and-feel for the Landlord console, pulled from the SAME theme system the real
 * dashboard uses (contexts/theme-context.tsx) rather than a hardcoded black/square-corner
 * palette. Landlord pages are outside /dashboard, so (per constants/colors.ts'
 * isDashboardRoute rule) the primary accent here always stays the factory default green,
 * exactly like the login/auth/landing pages do — only light/dark follows the visitor's
 * system/cookie preference, the same as everywhere else outside the dashboard.
 */
export function useLandlordUI() {
  const { theme, colors } = useTheme();
  const isDark = theme === "dark";
  return {
    isDark,
    primary: DEFAULT_PRIMARY_COLOR,
    page: colors.bg,
    card: colors.shadeBg,
    inner: colors.shadeBgSecond,
    text: colors.text,
    border: colors.border,
    muted: isDark ? "#ffffff80" : "#11111180",
    softShadow: isDark ? "0 1px 2px rgba(0,0,0,0.4)" : "0 1px 2px rgba(0,0,0,0.06)",
  };
}
export type LandlordUI = ReturnType<typeof useLandlordUI>;

/** Sun/moon switch for the Landlord console's light/dark mode — same toggleTheme() the real dashboard uses. */
export function ThemeToggle({ ui }: { ui: LandlordUI }) {
  const { toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={(e) => toggleTheme({ clientX: e.clientX, clientY: e.clientY })}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors"
      style={{ backgroundColor: ui.inner, borderColor: ui.border, color: ui.text }}
      aria-label="Toggle theme"
      title={ui.isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {ui.isDark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}

export function Card({ ui, className = "", style, children }: { ui: LandlordUI; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <div
      className={`rounded-2xl border p-5 ${className}`}
      style={{ backgroundColor: ui.card, borderColor: ui.border, boxShadow: ui.softShadow, color: ui.text, ...style }}
    >
      {children}
    </div>
  );
}

export function PageHeader({ ui, title, description }: { ui: LandlordUI; title: string; description?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-lg font-semibold tracking-tight" style={{ color: ui.text }}>
        {title}
      </h1>
      {description && (
        <p className="mt-1 text-sm" style={{ color: ui.muted }}>
          {description}
        </p>
      )}
    </div>
  );
}

export function PrimaryButton({ ui, onClick, disabled, children, type = "button" }: { ui: LandlordUI; onClick?: () => void; disabled?: boolean; children: ReactNode; type?: "button" | "submit" }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="rounded-xl px-4 py-2 text-sm font-semibold text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-40 disabled:hover:scale-100"
      style={{ backgroundColor: ui.primary }}
    >
      {children}
    </button>
  );
}

export function GhostButton({ ui, onClick, disabled, children }: { ui: LandlordUI; onClick?: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="rounded-xl border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-40"
      style={{ borderColor: ui.border, color: ui.text, backgroundColor: "transparent" }}
    >
      {children}
    </button>
  );
}

export function DangerButton({ ui, onClick, disabled, children }: { ui: LandlordUI; onClick?: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="rounded-xl border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-40"
      style={{ borderColor: "#ef444450", color: "#ef4444", backgroundColor: "transparent" }}
    >
      {children}
    </button>
  );
}

export function Input({ ui, ...props }: { ui: LandlordUI } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors ${props.className || ""}`}
      style={{ backgroundColor: ui.inner, borderColor: ui.border, color: ui.text }}
    />
  );
}

export function Th({ ui, className = "", children }: { ui: LandlordUI; className?: string; children: ReactNode }) {
  return (
    <th className={`px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide ${className}`} style={{ color: ui.muted }}>
      {children}
    </th>
  );
}

const SEVERITY_COLORS: Record<string, string> = {
  info: "#3b82f6",
  warning: "#f59e0b",
  critical: "#ef4444",
  trialing: "#3b82f6",
  active: "#22c55e",
  grace_period: "#f59e0b",
  read_only: "#f97316",
  purged: "#ef4444",
  locked: "#ef4444", // kept for any lingering reference to the old lifecycle naming
  suspended: "#ef4444",
};

export function Pill({ ui, tone, children }: { ui: LandlordUI; tone: string; children: ReactNode }) {
  const color = SEVERITY_COLORS[tone] || ui.muted;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
      style={{ backgroundColor: `${color}1a`, color }}
    >
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/*  Themed modal/confirm/prompt primitives — replace window.confirm/prompt/alert */
/*  so every dialog follows light/dark mode instead of the browser's native     */
/*  (always-light, untheme-able) dialogs.                                      */
/* -------------------------------------------------------------------------- */

export function Modal({
  ui,
  open,
  title,
  onClose,
  children,
  maxWidth = "max-w-md",
}: {
  ui: LandlordUI;
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0,0,0,0.45)" }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative w-full ${maxWidth} rounded-2xl border p-6 shadow-2xl`}
        style={{ backgroundColor: ui.card, borderColor: ui.border, color: ui.text }}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold tracking-tight">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full transition-colors"
            style={{ backgroundColor: ui.inner, color: ui.muted }}
          >
            <X size={15} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export type ConfirmState = {
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: "danger" | "primary";
  onConfirm: () => void | Promise<void>;
} | null;

/** Drop-in themed replacement for window.confirm(...). Render once per page, drive it via useState<ConfirmState>. */
export function ConfirmModal({
  ui,
  state,
  busy,
  onCancel,
}: {
  ui: LandlordUI;
  state: ConfirmState;
  busy: boolean;
  onCancel: () => void;
}) {
  if (!state) return null;
  const danger = state.tone !== "primary";
  const accent = danger ? "#ef4444" : ui.primary;
  return (
    <Modal ui={ui} open title={state.title} onClose={() => !busy && onCancel()} maxWidth="max-w-sm">
      <div className="mb-5 flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${accent}1f`, color: accent }}>
          {danger ? <AlertTriangle size={18} /> : <ShieldCheck size={18} />}
        </div>
        <p className="text-sm leading-relaxed" style={{ color: ui.muted }}>
          {state.message}
        </p>
      </div>
      <div className="flex justify-end gap-2">
        <GhostButton ui={ui} disabled={busy} onClick={onCancel}>
          Cancel
        </GhostButton>
        {danger ? (
          <DangerButton ui={ui} disabled={busy} onClick={() => state.onConfirm()}>
            {busy ? "Working…" : state.confirmLabel || "Confirm"}
          </DangerButton>
        ) : (
          <PrimaryButton ui={ui} disabled={busy} onClick={() => state.onConfirm()}>
            {busy ? "Working…" : state.confirmLabel || "Confirm"}
          </PrimaryButton>
        )}
      </div>
    </Modal>
  );
}

export type PromptState = {
  title: string;
  message?: string;
  placeholder: string;
  initialValue?: string;
  confirmLabel?: string;
  tone?: "danger" | "primary";
  required?: boolean;
  onSubmit: (value: string) => void | Promise<void>;
} | null;

/** Drop-in themed replacement for window.prompt(...). Render once per page, drive it via useState<PromptState>. */
export function PromptModal({
  ui,
  state,
  busy,
  onCancel,
}: {
  ui: LandlordUI;
  state: PromptState;
  busy: boolean;
  onCancel: () => void;
}) {
  const [value, setValue] = useState("");

  useEffect(() => {
    if (state) setValue(state.initialValue || "");
  }, [state]);

  if (!state) return null;
  const danger = state.tone === "danger";
  const required = state.required !== false;
  const disabled = busy || (required && !value.trim());

  return (
    <Modal ui={ui} open title={state.title} onClose={() => !busy && onCancel()} maxWidth="max-w-sm">
      <div className="mb-5 flex flex-col gap-3">
        {state.message && (
          <p className="text-sm leading-relaxed" style={{ color: ui.muted }}>
            {state.message}
          </p>
        )}
        <Input
          ui={ui}
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={state.placeholder}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !disabled) state.onSubmit(value.trim());
          }}
        />
      </div>
      <div className="flex justify-end gap-2">
        <GhostButton ui={ui} disabled={busy} onClick={onCancel}>
          Cancel
        </GhostButton>
        {danger ? (
          <DangerButton ui={ui} disabled={disabled} onClick={() => state.onSubmit(value.trim())}>
            {busy ? "Working…" : state.confirmLabel || "Confirm"}
          </DangerButton>
        ) : (
          <PrimaryButton ui={ui} disabled={disabled} onClick={() => state.onSubmit(value.trim())}>
            {busy ? "Working…" : state.confirmLabel || "Confirm"}
          </PrimaryButton>
        )}
      </div>
    </Modal>
  );
}
