"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, LogOut, Mail, Moon, Sparkles, Sun } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { logout } from "@/api/slices/authSlice";
import { useTheme } from "@/contexts/theme-context";
import { DrugArt } from "@/components/shop/DrugArt";

/* Shown instead of the whole dashboard (no sidebar, no menus) while the signed-in user has no hospital.
   The only things they can do: set up a hospital, answer an invitation, or sign out. */

const CREATE = "/dashboard/workspace/create";
const INVITES = "/dashboard/workspace/invitations";

const STEPS = [
  { n: "01", title: "Your hospital", text: "Name, type, contacts and address." },
  { n: "02", title: "Your team", text: "Invite doctors, nurses, pharmacists and front desk." },
  { n: "03", title: "Start seeing patients", text: "Check-in, consults, pharmacy and billing — ready to go." },
];

export function NoFacilityShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const dispatch = useAppDispatch();
  const { theme, toggleTheme, colors, primaryColor } = useTheme();
  const { user } = useAppSelector((s) => s.auth);
  const { me } = useAppSelector((s) => s.users);
  const invites = useAppSelector((s) => s.facilities.pendingInvites) ?? [];
  const profile: any = me || user;
  const firstName = profile?.firstName || "";
  const accent = primaryColor || "#16a34a";
  const dark = theme === "dark";

  const onAllowedPage = pathname.startsWith(CREATE) || pathname.startsWith(INVITES);

  async function signOut() {
    await dispatch(logout());
    window.location.replace("/login");
  }

  return (
    <div className="flex min-h-screen flex-col antialiased" style={{ backgroundColor: dark ? colors.shadeBgSecond : "#f3f3f1", color: colors.text }}>
      <header className="flex items-center justify-between gap-3 px-5 py-6 sm:px-12">
        <Link href={CREATE} className="text-lg font-bold uppercase tracking-tight">Medicules</Link>
        <div className="flex items-center gap-2">
          <button onClick={toggleTheme} aria-label="Toggle theme" className="flex h-9 w-9 items-center justify-center rounded-full border" style={{ borderColor: colors.border }}>
            {dark ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <button onClick={signOut} className="flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold" style={{ borderColor: colors.border }}>
            <LogOut size={13} /> Sign out
          </button>
        </div>
      </header>

      {onAllowedPage ? (
        <main className="mx-auto w-full max-w-5xl flex-1 px-3 pb-10 sm:px-6">
          {pathname.startsWith(INVITES) && (
            <Link href={CREATE} className="mb-4 inline-flex text-sm font-semibold" style={{ color: accent }}>
              ← Set up my own hospital instead
            </Link>
          )}
          {children}
        </main>
      ) : (
        <main className="flex-1">
          {/* headline + side note */}
          <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-14 pt-10 sm:px-12 md:grid-cols-[1.6fr_1fr] md:items-end md:pt-20">
            <div>
              <p className="mb-5 text-sm opacity-60">{firstName ? `Welcome, ${firstName}.` : "Welcome to Medicules."}</p>
              <h1 className="text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-6xl">
                Let&apos;s set up
                <br />
                <span className="inline-flex items-center gap-3 align-middle">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white sm:h-14 sm:w-14" style={{ background: accent }}>
                    <Sparkles size={22} />
                  </span>
                  your
                </span>{" "}
                <span className="px-2 text-white" style={{ background: accent }}>hospital.</span>
              </h1>
            </div>
            <div className="max-w-xs text-sm leading-relaxed opacity-80 md:justify-self-end">
              <p>Add your clinic, hospital or pharmacy to start seeing patients, managing stock and running your team. It takes about two minutes.</p>
              <Link href={CREATE} className="group mt-6 inline-flex items-center gap-1 border-b pb-1 text-sm font-semibold" style={{ borderColor: colors.text }}>
                Set up your hospital <ArrowUpRight size={15} className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </section>

          {/* full-width band */}
          <section className="relative h-56 overflow-hidden sm:h-80" style={{ background: `linear-gradient(120deg, ${accent} 0%, #0f172a 75%)` }} aria-hidden>
            <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(#fff 1px, transparent 1.2px)", backgroundSize: "16px 16px" }} />
            <div className="absolute left-[12%] top-1/2 -translate-y-1/2 scale-150 sm:scale-[2.2]"><DrugArt name="Paracetamol" form="tablet" bare /></div>
            <div className="absolute left-1/2 top-[30%] hidden scale-125 sm:block"><DrugArt name="Amoxicillin" form="capsule" bare /></div>
            <div className="absolute right-[12%] top-1/2 -translate-y-1/2 scale-150 sm:scale-[2]"><DrugArt name="Cough syrup" form="syrup" bare /></div>
          </section>

          {/* steps */}
          <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-12 md:grid-cols-[1fr_1.6fr]">
            <p className="text-xs font-medium uppercase tracking-wide opacity-70">/ How it works /</p>
            <div>
              <h2 className="text-3xl font-semibold leading-[1.08] tracking-[-0.03em] sm:text-4xl">
                One setup, and your whole hospital runs in one place — patients, pharmacy, lab and billing.
              </h2>
              <div className="mt-10 grid gap-8 sm:grid-cols-3">
                {STEPS.map((s) => (
                  <div key={s.n}>
                    <div className="text-5xl font-semibold tracking-tight" style={{ color: accent }}>{s.n}</div>
                    <div className="mt-2 text-sm font-semibold">{s.title}</div>
                    <p className="mt-1 text-xs opacity-60">{s.text}</p>
                  </div>
                ))}
              </div>
              <Link href={CREATE} className="mt-10 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90" style={{ background: accent }}>
                Set up your hospital <ArrowUpRight size={16} />
              </Link>

              {invites.length > 0 && (
                <Link href={INVITES} className="mt-8 flex max-w-md items-center justify-between gap-3 border-t pt-5 text-sm" style={{ borderColor: colors.border }}>
                  <span className="flex items-center gap-2">
                    <Mail size={16} style={{ color: accent }} />
                    You&apos;ve been invited to {invites.length === 1 ? "a hospital" : `${invites.length} hospitals`}
                  </span>
                  <span className="font-semibold" style={{ color: accent }}>View ↗</span>
                </Link>
              )}
              <p className="mt-8 border-t pt-5 text-xs opacity-60" style={{ borderColor: colors.border }}>
                Joining a team instead? Ask your hospital admin to invite {profile?.email || "your email"}.
              </p>
            </div>
          </section>
        </main>
      )}
    </div>
  );
}
