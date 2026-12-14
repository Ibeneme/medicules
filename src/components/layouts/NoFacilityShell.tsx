"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Building2, LogOut, Mail, Moon, Sun } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { logout } from "@/api/slices/authSlice";
import { useTheme } from "@/contexts/theme-context";

/* Shown instead of the whole dashboard (no sidebar, no menus) while the signed-in user has no facility.
   The only things they can do: set up a facility, answer an invitation, or sign out. */

const CREATE = "/dashboard/workspace/create";
const INVITES = "/dashboard/workspace/invitations";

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

  const onAllowedPage = pathname.startsWith(CREATE) || pathname.startsWith(INVITES);

  async function signOut() {
    await dispatch(logout());
    window.location.replace("/login");
  }

  return (
    <div className="flex min-h-screen flex-col antialiased" style={{ backgroundColor: colors.shadeBgSecond, color: colors.text }}>
      <header className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <Link href={CREATE} className="text-lg font-bold tracking-tight">
          Medicules
        </Link>
        <div className="flex items-center gap-2">
          <button onClick={toggleTheme} aria-label="Toggle theme" className="flex h-9 w-9 items-center justify-center rounded-full border" style={{ borderColor: colors.border }}>
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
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
              ← Set up my own facility instead
            </Link>
          )}
          {children}
        </main>
      ) : (
        <main className="flex flex-1 items-center justify-center px-4 pb-16">
          <div className="w-full max-w-lg text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl" style={{ background: `${accent}22`, color: accent }}>
              <Building2 size={28} />
            </div>
            <h1 className="mt-6 text-3xl font-semibold tracking-tight sm:text-4xl">
              {firstName ? `Welcome, ${firstName}.` : "Welcome to Medicules."}
              <br />
              <span className="opacity-50">Let&apos;s set up your facility.</span>
            </h1>
            <p className="mx-auto mt-4 max-w-sm text-sm opacity-70">
              Add your clinic, hospital or pharmacy to start seeing patients, managing stock and running your team. It takes about two minutes.
            </p>
            <Link
              href={CREATE}
              className="mt-8 inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:opacity-90"
              style={{ background: accent }}
            >
              Set up your facility <ArrowRight size={16} />
            </Link>

            {invites.length > 0 && (
              <Link
                href={INVITES}
                className="mx-auto mt-6 flex max-w-sm items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm"
                style={{ borderColor: colors.border, background: colors.shadeBg }}
              >
                <span className="flex items-center gap-2">
                  <Mail size={16} style={{ color: accent }} />
                  You&apos;ve been invited to {invites.length === 1 ? "a facility" : `${invites.length} facilities`}
                </span>
                <span className="font-semibold" style={{ color: accent }}>View</span>
              </Link>
            )}
            <p className="mt-8 text-xs opacity-50">Joining a team instead? Ask your facility admin to invite {profile?.email || "your email"}.</p>
          </div>
        </main>
      )}
    </div>
  );
}
