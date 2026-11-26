"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  KeyRound,
  Loader2,
  Moon,
  Sun,
  Eye,
  EyeOff,
  Activity,
  AlertTriangle,
} from "lucide-react";
import { landlordApi, setLandlordToken } from "@/lib/landlord/landlord-api";
import { useTheme } from "@/contexts/theme-context";

interface RateLimitState {
  message: string;
  lockedUntilIso?: string;
}

function extractIsoTimestamp(input?: string | null): string | null {
  if (!input) return null;
  const match = input.match(
    /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})/,
  );
  return match ? match[0] : null;
}

function formatRetryTime(isoOrText?: string | null): string | null {
  if (!isoOrText) return null;
  const candidate =
    extractIsoTimestamp(isoOrText) ?? isoOrText.replace(/\.+$/, "").trim();
  const date = new Date(candidate);
  if (Number.isNaN(date.getTime())) return null;

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function LandlordLoginPage() {
  const router = useRouter();
  const { colors, theme, toggleTheme } = useTheme();

  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [intentToken, setIntentToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [rateLimit, setRateLimit] = useState<RateLimitState | null>(null);
  const [loading, setLoading] = useState(false);

  const isDark = theme === "dark";
  const isRateLimited = Boolean(rateLimit);

  // Automatically clear rate-limit lock once lockedUntil has passed
  useEffect(() => {
    if (!rateLimit?.lockedUntilIso) return;

    const targetMs = new Date(rateLimit.lockedUntilIso).getTime();
    if (Number.isNaN(targetMs)) return;

    const remainingMs = targetMs - Date.now();
    if (remainingMs <= 0) {
      setRateLimit(null);
      return;
    }

    const timer = window.setTimeout(() => {
      setRateLimit(null);
    }, remainingMs);

    return () => window.clearTimeout(timer);
  }, [rateLimit]);

  function handleAuthError(err: any, fallbackMessage: string) {
    const data = err?.response?.data;
    const msg: string = data?.message || fallbackMessage;
    const lockedUntilIso =
      extractIsoTimestamp(data?.lockedUntil) ??
      extractIsoTimestamp(msg) ??
      undefined;

    if (
      msg.toLowerCase().includes("too many attempts") ||
      Boolean(lockedUntilIso)
    ) {
      setError(null);
      setRateLimit({
        message: msg,
        lockedUntilIso,
      });
    } else {
      setRateLimit(null);
      setError(msg);
    }
  }

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRateLimit(null);
    setLoading(true);
    try {
      const res = await landlordApi.post("/auth/login", { email, password });
      setIntentToken(res.data.data.intentToken);
      setStep(2);
    } catch (err: any) {
      handleAuthError(err, "Invalid email or password");
    } finally {
      setLoading(false);
    }
  }

  async function submitOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRateLimit(null);
    setLoading(true);
    try {
      const res = await landlordApi.post("/auth/login/verify", {
        intentToken,
        otp,
      });
      setLandlordToken(res.data.data.accessToken);
      router.push("/landlord");
    } catch (err: any) {
      handleAuthError(err, "Invalid or expired code");
    } finally {
      setLoading(false);
    }
  }

  const muted = isDark ? "#9ca3af" : "#6b7280";
  const border = isDark ? "#27272a" : "#e5e7eb";
  const inputBg = isDark ? "#18181b" : "#ffffff";

  const formattedRetryTime = formatRetryTime(
    rateLimit?.lockedUntilIso ?? rateLimit?.message,
  );

  return (
    <div
      className="relative min-h-screen w-full flex"
      style={{ backgroundColor: colors.bg, color: colors.text }}
    >
      {/* Theme Toggle */}
      <button
        type="button"
        aria-label="Toggle theme"
        onClick={(e) => toggleTheme({ clientX: e.clientX, clientY: e.clientY })}
        className="fixed right-5 top-5 z-20 flex h-10 w-10 items-center justify-center rounded-xl border transition hover:opacity-80"
        style={{
          backgroundColor: colors.shadeBg,
          borderColor: border,
          color: colors.text,
        }}
      >
        {isDark ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      {/* Left Panel — Branding */}
      <div className="hidden lg:flex lg:w-[52%] xl:w-[56%] relative">
        <div
          className="absolute inset-0 m-5 rounded-3xl overflow-hidden flex flex-col justify-between p-10"
          style={{
            backgroundColor: colors.shadeBg,
            border: `1px solid ${border}`,
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl"
              style={{
                backgroundColor: colors.primary,
                color: colors.invertedText ?? "#fff",
              }}
            >
              <Activity size={20} />
            </div>
            <div>
              <div className="font-semibold text-sm">Medicules</div>
              <div className="text-xs" style={{ color: muted }}>
                Platform Operations
              </div>
            </div>
          </div>

          <div className="max-w-md space-y-4">
            <h2 className="text-3xl font-semibold tracking-tight leading-tight">
              Centralized control for connected EMR
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: muted }}>
              Manage tenants, broadcast platform announcements, and monitor
              system health from a single secure command space.
            </p>
          </div>

          <div
            className="flex items-center gap-2 text-xs"
            style={{ color: muted }}
          >
            <ShieldCheck size={14} />
            <span>Landlord Console · Restricted Access</span>
          </div>
        </div>
      </div>

      {/* Right — Login */}
      <div className="flex-1 flex items-center justify-center px-4 py-16 lg:px-12">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 flex items-center gap-2.5">
            <ShieldCheck size={22} style={{ color: colors.primary }} />
            <h1 className="text-xl font-semibold tracking-tight">
              Landlord Console
            </h1>
          </div>

          {rateLimit && (
            <div
              className="mb-6 rounded-xl px-4 py-3.5 text-sm flex gap-3"
              style={{
                backgroundColor: "rgba(245, 158, 11, 0.1)",
                color: "#d97706",
                border: "1px solid rgba(245, 158, 11, 0.25)",
              }}
            >
              <AlertTriangle size={18} className="shrink-0 mt-0.5" />
              <div>
                <div className="font-medium">Too many attempts</div>
                <div className="mt-0.5 opacity-90">
                  {formattedRetryTime
                    ? `Please try again after ${formattedRetryTime}.`
                    : rateLimit.message}
                </div>
              </div>
            </div>
          )}

          {error && (
            <div
              className="mb-6 rounded-xl px-4 py-3.5 text-sm flex gap-3"
              style={{
                backgroundColor: "rgba(239, 68, 68, 0.1)",
                color: "#ef4444",
                border: "1px solid rgba(239, 68, 68, 0.2)",
              }}
            >
              <AlertTriangle size={18} className="shrink-0 mt-0.5" />
              <div>
                <div className="font-medium">Sign-in failed</div>
                <div className="mt-0.5 opacity-90">{error}</div>
              </div>
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={submitPassword} className="space-y-5">
              <div>
                <label
                  htmlFor="landlord-email"
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: muted }}
                >
                  Email
                </label>
                <input
                  id="landlord-email"
                  type="email"
                  required
                  disabled={loading || isRateLimited}
                  placeholder="admin@boringthinkers.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl px-4 py-3 text-sm outline-none transition focus:ring-2 disabled:opacity-60"
                  style={{
                    backgroundColor: inputBg,
                    color: colors.text,
                    border: `1px solid ${border}`,
                    // @ts-ignore
                    "--tw-ring-color": colors.primary,
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="landlord-password"
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: muted }}
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="landlord-password"
                    type={showPassword ? "text" : "password"}
                    required
                    disabled={loading || isRateLimited}
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl pl-4 pr-11 py-3 text-sm outline-none transition focus:ring-2 disabled:opacity-60"
                    style={{
                      backgroundColor: inputBg,
                      color: colors.text,
                      border: `1px solid ${border}`,
                      // @ts-ignore
                      "--tw-ring-color": colors.primary,
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    disabled={loading || isRateLimited}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 disabled:opacity-50"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || isRateLimited}
                className="w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-medium transition disabled:opacity-70"
                style={{
                  backgroundColor: colors.primary,
                  color: colors.invertedText ?? "#fff",
                }}
              >
                {loading && <Loader2 size={16} className="animate-spin" />}
                {loading ? "Signing in..." : "Continue"}
              </button>
            </form>
          ) : (
            <form onSubmit={submitOtp} className="space-y-5">
              <div
                className="flex items-center gap-2 rounded-xl px-4 py-3 text-sm"
                style={{
                  backgroundColor: colors.shadeBg,
                  border: `1px solid ${border}`,
                  color: muted,
                }}
              >
                <KeyRound size={16} style={{ color: colors.primary }} />
                <span>Code sent to {email}</span>
              </div>

              <div>
                <label
                  htmlFor="landlord-otp"
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: muted }}
                >
                  6-digit code
                </label>
                <input
                  id="landlord-otp"
                  type="text"
                  required
                  disabled={loading || isRateLimited}
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  className="w-full rounded-xl px-4 py-3 text-center text-2xl font-semibold tracking-[0.4em] outline-none transition focus:ring-2 disabled:opacity-60"
                  style={{
                    backgroundColor: inputBg,
                    color: colors.text,
                    border: `1px solid ${border}`,
                    // @ts-ignore
                    "--tw-ring-color": colors.primary,
                  }}
                />
              </div>

              <div className="space-y-3">
                <button
                  type="submit"
                  disabled={loading || otp.length < 6 || isRateLimited}
                  className="w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-medium transition disabled:opacity-60"
                  style={{
                    backgroundColor: colors.primary,
                    color: colors.invertedText ?? "#fff",
                  }}
                >
                  {loading && <Loader2 size={16} className="animate-spin" />}
                  {loading ? "Verifying..." : "Verify & sign in"}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setStep(1);
                    setOtp("");
                    setError(null);
                  }}
                  className="w-full text-center text-xs font-medium transition hover:opacity-80 disabled:opacity-50"
                  style={{ color: muted }}
                >
                  Use a different account
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
