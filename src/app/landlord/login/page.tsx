"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, KeyRound, Loader2 } from "lucide-react";
import { landlordApi, setLandlordToken } from "@/lib/landlord/landlord-api";
import { useLandlordUI, Input, PrimaryButton, ThemeToggle } from "@/components/landlord/LandlordUI";

export default function LandlordLoginPage() {
  const router = useRouter();
  const ui = useLandlordUI();
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [intentToken, setIntentToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await landlordApi.post("/auth/login", { email, password });
      setIntentToken(res.data.data.intentToken);
      setStep(2);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  }

  async function submitOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await landlordApi.post("/auth/login/verify", { intentToken, otp });
      setLandlordToken(res.data.data.accessToken);
      router.push("/landlord");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Invalid or expired code");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4" style={{ backgroundColor: ui.page, color: ui.text }}>
      <div className="absolute right-4 top-4">
        <ThemeToggle ui={ui} />
      </div>
      <div className="w-full max-w-sm rounded-2xl border p-8 shadow-xl" style={{ backgroundColor: ui.card, borderColor: ui.border }}>
        <div className="mb-8 flex items-center gap-2">
          <ShieldCheck size={22} style={{ color: ui.primary }} />
          <h1 className="text-lg font-semibold tracking-tight">Landlord Console</h1>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "#ef444450", backgroundColor: "#ef44441a", color: "#ef4444" }}>
            {error}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={submitPassword} className="flex flex-col gap-4">
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wide" style={{ color: ui.muted }}>
                Email
              </label>
              <Input
                ui={ui}
                type="email"
                required
                placeholder="admin@boringthinkers.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wide" style={{ color: ui.muted }}>
                Password
              </label>
              <Input
                ui={ui}
                type="password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="mt-2">
              <PrimaryButton ui={ui} type="submit" disabled={loading}>
                <span className="flex items-center justify-center gap-2">
                  {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                  Continue
                </span>
              </PrimaryButton>
            </div>
          </form>
        ) : (
          <form onSubmit={submitOtp} className="flex flex-col gap-4">
            <div className="flex items-center gap-2 text-sm" style={{ color: ui.muted }}>
              <KeyRound size={16} />A code was sent to {email}
            </div>
            <div>
              <label className="mb-1 block text-xs uppercase tracking-wide" style={{ color: ui.muted }}>
                6-digit code
              </label>
              <Input
                ui={ui}
                type="text"
                required
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                className="text-center text-lg tracking-[0.5em]"
              />
            </div>
            <div className="mt-2">
              <PrimaryButton ui={ui} type="submit" disabled={loading}>
                <span className="flex items-center justify-center gap-2">
                  {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                  Verify &amp; sign in
                </span>
              </PrimaryButton>
            </div>
            <button type="button" onClick={() => setStep(1)} className="text-xs underline" style={{ color: ui.muted }}>
              Use a different account
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
