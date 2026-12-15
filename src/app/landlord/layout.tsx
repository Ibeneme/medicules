"use client";

import { Suspense, useEffect, useRef, useState } from "react";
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
  LifeBuoy,
  Bell,
  ChevronRight,
  History,
  PanelLeft,
  Search,
  Star,
  CalendarCheck,
} from "lucide-react";
import {
  getLandlordToken,
  clearLandlordToken,
  landlordApi,
} from "@/lib/landlord/landlord-api";
import { ThemeProvider, useTheme } from "@/contexts/theme-context";
import { DashboardI18nProvider, DashboardLanguageToggle } from "@/i18n/dashboard-provider";

const SECTIONS: { title: string; items: { href: string; label: string; icon: typeof LayoutDashboard }[] }[] = [
  {
    title: "Dashboards",
    items: [
      { href: "/landlord", label: "Overview", icon: LayoutDashboard },
      { href: "/landlord/tenants", label: "Tenants", icon: Building2 },
      { href: "/landlord/billing", label: "Billing", icon: CreditCard },
      { href: "/landlord/pricing", label: "Pricing Plans", icon: Tags },
    ],
  },
  {
    title: "Engage",
    items: [
      { href: "/landlord/support", label: "Support Inbox", icon: LifeBuoy },
      { href: "/landlord/demo-requests", label: "Demo Requests", icon: CalendarCheck },
      { href: "/landlord/announcements", label: "Announcements", icon: Megaphone },
      { href: "/landlord/mail-groups", label: "Mail Groups", icon: Mail },
    ],
  },
  { title: "Security", items: [{ href: "/landlord/audit-logs", label: "Audit Logs", icon: ScrollText }] },
];
const NAV = SECTIONS.flatMap((s) => s.items.map((i) => ({ ...i, section: s.title })));
const isActive = (pathname: string, href: string) => pathname === href || (href !== "/landlord" && pathname.startsWith(href));

function LandlordChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { colors, theme, toggleTheme } = useTheme();
  const [ready, setReady] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [collapsed, setCollapsed] = useState(false); // desktop sidebar
  const [drawer, setDrawer] = useState(false); // mobile sidebar
  const [openTickets, setOpenTickets] = useState(0);
  const [q, setQ] = useState("");
  const [qFocus, setQFocus] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const dark = theme === "dark";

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

  // unread support count for the bell + nav badge
  useEffect(() => {
    if (!ready || pathname === "/landlord/login") return;
    const load = () =>
      landlordApi
        .get("/support/tickets", { params: { status: "active" } })
        .then((r) => setOpenTickets((r.data.data.tickets as any[]).reduce((t, x) => t + (x.unreadForAdmin || 0), 0)))
        .catch(() => {});
    load();
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, [ready, pathname]);

  // ⌘/ or Ctrl+/ focuses search
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  useEffect(() => setDrawer(false), [pathname]);

  const handleLogout = () => {
    clearLandlordToken();
    setShowLogoutModal(false);
    router.replace("/landlord/login");
  };

  if (pathname === "/landlord/login") return <>{children}</>;
  if (!ready) return null;

  const current = NAV.filter((n) => isActive(pathname, n.href)).sort((a, b) => b.href.length - a.href.length)[0];
  const hits = q.trim() ? NAV.filter((n) => n.label.toLowerCase().includes(q.trim().toLowerCase())) : [];
  const muted = { color: colors.text, opacity: 0.45 };
  const frame = dark ? "#0f0f10" : "#ffffff";
  const hover = dark ? "hover:bg-white/5" : "hover:bg-black/[0.04]";
  const activeBg = dark ? "rgba(255,255,255,.08)" : "rgba(0,0,0,.05)";

  const sidebar = (
    <div className="flex h-full flex-col px-4 py-5">
      <div className="mb-6 flex items-center gap-2 px-1">
        <span className="grid h-7 w-7 place-items-center rounded-full" style={{ background: dark ? "#fff" : "#111", color: dark ? "#111" : "#fff" }}>
          <ShieldCheck size={14} />
        </span>
        <span className="text-sm font-semibold">Medicules HQ</span>
        <button className="ml-auto lg:hidden" onClick={() => setDrawer(false)} aria-label="Close menu"><X size={16} /></button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto">
        {SECTIONS.map((sec) => (
          <div key={sec.title}>
            <div className="mb-1.5 px-2 text-xs" style={muted}>{sec.title}</div>
            <ul className="space-y-0.5">
              {sec.items.map((item) => {
                const active = current?.href === item.href;
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link href={item.href} className={`relative flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition ${hover}`} style={active ? { background: activeBg, fontWeight: 500 } : { opacity: 0.85 }}>
                      {active && <span className="absolute -left-1 top-1/2 h-4 w-1 -translate-y-1/2 rounded-full" style={{ background: colors.text }} />}
                      <ChevronRight size={12} style={{ opacity: active ? 0 : 0.3 }} />
                      <Icon size={15} strokeWidth={1.75} />
                      <span className="truncate">{item.label}</span>
                      {item.href === "/landlord/support" && openTickets > 0 && (
                        <span className="ml-auto rounded-md px-1.5 text-[10px] font-semibold text-white" style={{ background: "#ef4444" }}>{openTickets}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <button onClick={() => setShowLogoutModal(true)} className={`mt-4 flex items-center gap-2 rounded-lg px-2 py-2 text-sm ${hover}`} style={{ opacity: 0.7 }}>
        <LogOut size={15} /> Sign out
      </button>
      <div className="mt-3 flex items-center justify-center gap-1.5 text-xs" style={muted}>
        <ShieldCheck size={12} /> medicules
      </div>
    </div>
  );

  return (
    <div className="min-h-screen p-0 sm:p-4 lg:p-6" style={{ backgroundColor: dark ? "#000" : "#e9e9ea", color: colors.text }}>
      <div className="flex min-h-screen overflow-hidden sm:min-h-[calc(100vh-2rem)] sm:rounded-[22px] lg:min-h-[calc(100vh-3rem)]" style={{ background: frame }}>
        {/* desktop sidebar */}
        {!collapsed && (
          <aside className="hidden w-56 shrink-0 border-r lg:block" style={{ borderColor: colors.border }}>{sidebar}</aside>
        )}
        {/* mobile drawer */}
        {drawer && (
          <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setDrawer(false)}>
            <div className="absolute inset-0 bg-black/40" />
            <aside className="relative h-full w-64" style={{ background: frame }} onClick={(e) => e.stopPropagation()}>{sidebar}</aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {/* top bar */}
          <header className="flex items-center gap-3 border-b px-4 py-3 sm:px-6" style={{ borderColor: colors.border }}>
            <button onClick={() => (window.innerWidth >= 1024 ? setCollapsed((c) => !c) : setDrawer(true))} className={`grid h-7 w-7 place-items-center rounded-md ${hover}`} aria-label="Toggle sidebar">
              <PanelLeft size={16} />
            </button>
            <Star size={15} className="hidden sm:block" style={muted} />
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden truncate sm:inline" style={muted}>{current?.section ?? "Dashboards"}</span>
              <span className="hidden sm:inline" style={muted}>/</span>
              <span className="truncate font-medium">{current?.label ?? "Overview"}</span>
            </div>

            <div className="ml-auto flex items-center gap-1">
              <div className="relative hidden md:block">
                <div className="flex w-48 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm" style={{ background: activeBg }}>
                  <Search size={14} style={muted} />
                  <input
                    ref={searchRef}
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    onFocus={() => setQFocus(true)}
                    onBlur={() => setTimeout(() => setQFocus(false), 150)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && hits[0]) {
                        router.push(hits[0].href);
                        setQ("");
                        searchRef.current?.blur();
                      }
                    }}
                    placeholder="Search"
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                  />
                  <kbd className="text-[11px]" style={muted}>⌘/</kbd>
                </div>
                {qFocus && hits.length > 0 && (
                  <ul className="absolute right-0 z-30 mt-1 w-56 overflow-hidden rounded-xl border py-1 text-sm shadow-lg" style={{ background: frame, borderColor: colors.border }}>
                    {hits.map((h) => (
                      <li key={h.href}>
                        <Link href={h.href} onClick={() => setQ("")} className={`flex items-center gap-2 px-3 py-2 ${hover}`}>
                          <h.icon size={14} /> {h.label}
                          <span className="ml-auto text-[11px]" style={muted}>{h.section}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <DashboardLanguageToggle
                borderColor={colors.border}
                backgroundColor={activeBg}
                color={colors.text}
              />
              <button onClick={(e) => toggleTheme({ clientX: e.clientX, clientY: e.clientY })} className={`grid h-8 w-8 place-items-center rounded-md ${hover}`} aria-label="Toggle theme">
                {dark ? <Sun size={16} /> : <Moon size={16} />}
              </button>
              <Link href="/landlord/audit-logs" className={`grid h-8 w-8 place-items-center rounded-md ${hover}`} aria-label="Audit log">
                <History size={16} />
              </Link>
              <Link href="/landlord/support" className={`relative grid h-8 w-8 place-items-center rounded-md ${hover}`} aria-label="Support inbox">
                <Bell size={16} />
                {openTickets > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />}
              </Link>
              <button onClick={() => setShowLogoutModal(true)} className={`grid h-8 w-8 place-items-center rounded-md ${hover}`} aria-label="Sign out">
                <LogOut size={16} />
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>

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
    <DashboardI18nProvider>
      <ThemeProvider>
        <Suspense fallback={null}>
          <LandlordChrome>{children}</LandlordChrome>
        </Suspense>
      </ThemeProvider>
    </DashboardI18nProvider>
  );
}