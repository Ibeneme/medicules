"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  Building2,
  Mail,
  Megaphone,
  CreditCard,
  Tags,
  ScrollText,
  LogOut,
  ShieldCheck,
  X,
  Sun,
  Moon,
} from "lucide-react";
import {
  getLandlordToken,
  clearLandlordToken,
} from "@/lib/landlord/landlord-api";
import { ThemeProvider, useTheme } from "@/contexts/theme-context";

const NAV = [
  { href: "/landlord", label: "Overview", icon: LayoutDashboard },
  { href: "/landlord/tenants", label: "Tenants", icon: Building2 },
  { href: "/landlord/mail-groups", label: "Mail Groups", icon: Mail },
  { href: "/landlord/announcements", label: "Announcements", icon: Megaphone },
  { href: "/landlord/pricing", label: "Pricing Plans", icon: Tags },
  { href: "/landlord/billing", label: "Billing", icon: CreditCard },
  { href: "/landlord/audit-logs", label: "Audit Logs", icon: ScrollText },
];

function ThemeToggleButton({
  colors,
  theme,
  toggleTheme,
}: {
  colors: ReturnType<typeof useTheme>["colors"];
  theme: ReturnType<typeof useTheme>["theme"];
  toggleTheme: ReturnType<typeof useTheme>["toggleTheme"];
}) {
  return (
    <button
      onClick={(e) => toggleTheme({ clientX: e.clientX, clientY: e.clientY })}
      className="flex h-8 w-8 items-center justify-center rounded-lg transition hover:opacity-80"
      style={{ backgroundColor: colors.shadeBgSecond, color: colors.text }}
      aria-label="Toggle theme"
    >
      {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
    </button>
  );
}

function LandlordChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { colors, theme, toggleTheme } = useTheme();
  const [ready, setReady] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  useEffect(() => {
    if (pathname === "/landlord/login") {
      setReady(true);
      return;
    }
    if (!getLandlordToken()) {
      router.replace("/landlord/login");
      return;
    }
    setReady(true);
  }, [pathname, router]);

  const handleLogout = () => {
    clearLandlordToken();
    setShowLogoutModal(false);
    router.replace("/landlord/login");
  };

  if (pathname === "/landlord/login") return <>{children}</>;
  if (!ready) return null;

  return (
    <div
      className="flex min-h-screen"
      style={{ backgroundColor: colors.shadeBgSecond, color: colors.text }}
    >
      <aside
        className="flex w-64 flex-col border-r"
        style={{ borderColor: colors.border, backgroundColor: colors.shadeBg }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-5"
          style={{ borderColor: colors.border }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{
                backgroundColor: `${colors.primary}15`,
                color: colors.primary,
              }}
            >
              <ShieldCheck size={16} />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight">
                Landlord
              </div>
              <div
                className="text-[11px]"
                style={{ color: colors.text, opacity: 0.5 }}
              >
                Console
              </div>
            </div>
          </div>
          <ThemeToggleButton
            colors={colors}
            theme={theme}
            toggleTheme={toggleTheme}
          />
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/landlord" && pathname.startsWith(item.href));
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className="relative flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-all"
                style={
                  active
                    ? {
                        backgroundColor: `${colors.primary}12`,
                        color: colors.primary,
                        fontWeight: 500,
                      }
                    : { color: colors.text, opacity: 0.6 }
                }
              >
                {active && (
                  <span
                    className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full"
                    style={{ backgroundColor: colors.primary }}
                  />
                )}
                <Icon size={16} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div
          className="border-t px-3 py-3"
          style={{ borderColor: colors.border }}
        >
          <button
            onClick={() => setShowLogoutModal(true)}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors hover:opacity-80"
            style={{ color: colors.text, opacity: 0.6 }}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6 lg:p-8">{children}</main>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="absolute inset-0"
            style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
            onClick={() => setShowLogoutModal(false)}
          />

          {/* Modal */}
          <div
            className="relative w-full max-w-sm rounded-2xl p-6 shadow-2xl"
            style={{
              backgroundColor: colors.shadeBg,
              border: `1px solid ${colors.border}`,
            }}
          >
            <button
              onClick={() => setShowLogoutModal(false)}
              className="absolute right-4 top-4 rounded-lg p-1 transition hover:opacity-70"
              style={{ color: colors.text, opacity: 0.6 }}
            >
              <X size={18} />
            </button>

            <div className="mb-5 flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: "rgba(239, 68, 68, 0.12)",
                  color: "#ef4444",
                }}
              >
                <LogOut size={18} />
              </div>
              <div>
                <h3 className="font-semibold">Sign out</h3>
                <p
                  className="text-sm"
                  style={{ color: colors.text, opacity: 0.6 }}
                >
                  Are you sure you want to sign out?
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowLogoutModal(false)}
                className="flex-1 rounded-xl py-2.5 text-sm font-medium transition hover:opacity-80"
                style={{
                  backgroundColor: colors.shadeBgSecond,
                  border: `1px solid ${colors.border}`,
                  color: colors.text,
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleLogout}
                className="flex-1 rounded-xl py-2.5 text-sm font-medium transition hover:opacity-90"
                style={{
                  backgroundColor: "#ef4444",
                  color: "#ffffff",
                }}
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LandlordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider>
      <Suspense fallback={null}>
        <LandlordChrome>{children}</LandlordChrome>
      </Suspense>
    </ThemeProvider>
  );
}