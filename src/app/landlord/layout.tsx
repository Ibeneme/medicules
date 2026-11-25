"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  Building2,
  Mail,
  Megaphone,
  CreditCard,
  ScrollText,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { getLandlordToken, clearLandlordToken } from "@/lib/landlord/landlord-api";
import { ThemeProvider } from "@/contexts/theme-context";
import { useLandlordUI, ThemeToggle } from "@/components/landlord/LandlordUI";

const NAV = [
  { href: "/landlord", label: "Overview", icon: LayoutDashboard },
  { href: "/landlord/tenants", label: "Tenants", icon: Building2 },
  { href: "/landlord/mail-groups", label: "Mail Groups", icon: Mail },
  { href: "/landlord/announcements", label: "Announcements", icon: Megaphone },
  { href: "/landlord/billing", label: "Billing", icon: CreditCard },
  { href: "/landlord/audit-logs", label: "Audit Logs", icon: ScrollText },
];

function LandlordChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const ui = useLandlordUI();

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

  if (pathname === "/landlord/login") return <>{children}</>;
  if (!ready) return null;

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: ui.page, color: ui.text }}>
      <aside className="flex w-60 flex-col border-r px-4 py-6" style={{ borderColor: ui.border, backgroundColor: ui.card }}>
        <div className="mb-8 flex items-center justify-between gap-2 px-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={20} style={{ color: ui.primary }} />
            <span className="text-sm font-semibold tracking-tight">Landlord Console</span>
          </div>
          <ThemeToggle ui={ui} />
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((item) => {
            const active = pathname === item.href || (item.href !== "/landlord" && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors"
                style={
                  active
                    ? { backgroundColor: `${ui.primary}1a`, color: ui.primary, fontWeight: 600 }
                    : { color: ui.muted }
                }
              >
                <Icon size={16} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <button
          onClick={() => {
            clearLandlordToken();
            router.replace("/landlord/login");
          }}
          className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors"
          style={{ color: ui.muted }}
        >
          <LogOut size={16} />
          Sign out
        </button>
      </aside>
      <main className="flex-1 overflow-y-auto p-8">{children}</main>
    </div>
  );
}

export default function LandlordLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <LandlordChrome>{children}</LandlordChrome>
    </ThemeProvider>
  );
}
