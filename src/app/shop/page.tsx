import type { Metadata } from "next";
import { ArrowUpRight, Bike, Clock, Compass, CreditCard, Plus, ShieldCheck, Sun } from "lucide-react";
import { DrugArt } from "@/components/shop/DrugArt";
import { SHOP_BASE, SITE_URL } from "@/lib/shop/seo";
import { DashboardLanguageToggle } from "@/i18n/dashboard-provider";

/* shop.medicules.com — landing page for pharmacies: open an online store on Medicules.
   The buttons go to medicules.com/start-store, which knows the sign-in: signed in → store setup, else → sign up. */

const START = `${SITE_URL}/start-store`;
const SHOP_HOST = SHOP_BASE.replace(/^https?:\/\//, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { absolute: "Medicules Shop — Open your pharmacy's online store" },
  description:
    "Sell medicines online in minutes. Your own store page, online payments, delivery with your riders, patient-ID checkout and live chat — run from your Medicules pharmacy.",
  alternates: { canonical: `${SHOP_BASE}/` },
  openGraph: {
    type: "website",
    url: `${SHOP_BASE}/`,
    siteName: "Medicules Shop",
    title: "Open your pharmacy's online store",
    description: "Your own store link, Paystack payments, delivery with riders and live chat — built into Medicules.",
  },
  twitter: { card: "summary_large_image", title: "Medicules Shop", description: "Open your pharmacy's online store in minutes." },
};

/* coloured "film strip" tiles (no stock photos: the same 3D drug art the stores use) */
const STRIP: [string, string, string][] = [
  ["Vitamin C", "tablet", "linear-gradient(180deg,#f6c66b,#e0782f)"],
  ["Cough syrup", "syrup", "linear-gradient(180deg,#8fb4ff,#2f4fd8)"],
  ["Paracetamol", "tablet", "linear-gradient(160deg,#ff9a62,#b5321f 60%,#3a0d08)"],
  ["Insulin", "injection", "linear-gradient(180deg,#9ee6c8,#1f8a62)"],
  ["Amoxicillin", "capsule", "linear-gradient(180deg,#f4b6cf,#a83d6b)"],
  ["Zinc", "tablet", "linear-gradient(180deg,#d9d2ff,#5a4bd1)"],
];

const FAQ = [
  ["How much does it cost to open a store?", "Setting up your store is free. Paystack charges its normal fee on each payment; the rest goes to your own Paystack account."],
  ["Do I need to be on Medicules already?", "No. Sign up and set up your pharmacy, then open your store. If you're already on Medicules, the button takes you straight to store setup."],
  ["Who delivers the orders?", "Your own riders — you add the rider's details when you dispatch. Pickars delivery is coming soon for Port Harcourt."],
  ["Can customers pay on delivery?", "No — every order is paid online first. Unpaid carts never show up as orders, so you never prepare for no-shows."],
];

const Tag = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-block rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-700">{children}</span>
);

function Cta({ label = "Set up your store", light }: { label?: string; light?: boolean }) {
  return (
    <a href={START} className="group inline-flex items-center gap-1">
      <span className={`rounded-full px-6 py-3 text-sm font-medium ${light ? "bg-white text-neutral-900" : "bg-neutral-900 text-white"}`}>{label}</span>
      <span className={`flex h-11 w-11 items-center justify-center rounded-full transition group-hover:rotate-45 ${light ? "bg-white text-neutral-900" : "bg-neutral-900 text-white"}`}>
        <ArrowUpRight size={17} />
      </span>
    </a>
  );
}

export default function ShopLanding() {
  return (
    <main className="min-h-screen bg-[#f3f3f3] text-neutral-900">
      {/* ── cinematic hero ── */}
      <section className="relative overflow-hidden bg-[#120d09] text-white">
        <div className="absolute inset-0" style={{ background: "radial-gradient(70% 90% at 70% 40%, #6b3a1c 0%, #2a160b 45%, #0d0906 80%)" }} aria-hidden />
        <div className="absolute right-[12%] top-1/2 hidden -translate-y-1/2 scale-[2.4] opacity-90 md:block" aria-hidden>
          <DrugArt name="Paracetamol" form="tablet" bare />
        </div>
        <div className="relative mx-auto flex min-h-[88vh] max-w-7xl flex-col px-5 pb-8 pt-6 sm:px-8">
          {/* pinned top bar: stays at the top while scrolling */}
          <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#120d09]/80 text-white backdrop-blur-md">
           <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
            <a href={SITE_URL} className="text-xl font-bold tracking-tight">MEDICULES <span className="font-normal text-white/50">Shop</span></a>
            <nav className="flex items-center gap-4 text-xs sm:gap-6 sm:text-sm">
              <a href="#about" className="hidden text-white/80 hover:text-white sm:inline">About</a>
              <a href="#why" className="hidden text-white/80 hover:text-white sm:inline">Why us</a>
              <a href="#faq" className="hidden text-white/80 hover:text-white sm:inline">FAQ</a>
              <DashboardLanguageToggle
                borderColor="rgba(255,255,255,0.25)"
                backgroundColor="rgba(255,255,255,0.06)"
                color="#ffffff"
              />
              <a href={START} className="rounded-full border border-white/30 px-4 py-1.5 hover:bg-white/10">Get started</a>
            </nav>
           </div>
          </header>

          <h1 className="mt-24 max-w-3xl text-4xl font-medium leading-[1.08] tracking-tight sm:mt-32 sm:text-6xl">
            Your pharmacy, open online — paid upfront, delivered by your riders.
          </h1>
          <div className="mt-8"><Cta light /></div>

          <div className="mt-auto flex flex-wrap items-end justify-between gap-6 pt-16">
            <div className="grid grid-cols-3 gap-6 text-xs text-white/80 sm:gap-12 sm:text-sm">
              <div><div className="text-white">Pay online</div>Card · Transfer · USSD</div>
              <div><a href="#why" className="text-white underline underline-offset-2">Rider tracking</a><div>Know who&apos;s coming</div></div>
              <div><div className="text-white">Patient ID</div>Orders on their record</div>
            </div>
            <div className="hidden w-72 overflow-hidden rounded-xl bg-black/40 p-4 ring-1 ring-white/10 backdrop-blur md:block">
              <div className="text-[11px] text-white/50">{SHOP_HOST}/your-pharmacy</div>
              <div className="mt-2 flex items-center justify-between text-sm"><span>ORD-00012 · ₦1,540</span><span className="text-green-400">Paid</span></div>
              <div className="mt-2 flex items-center justify-between rounded-lg bg-white/10 px-3 py-2 text-xs"><span>Chinedu O. · Motorbike</span><span className="text-amber-300">On the way</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* ── about: two-tone statement + cards + stats ── */}
      <section id="about" className="mx-auto max-w-7xl scroll-mt-24 px-3 pt-16 sm:px-8 sm:pt-20">
        <div className="rounded-[32px] bg-white p-5 sm:p-10">
          <div className="grid gap-6 md:grid-cols-[1fr_2.2fr]">
            <div><Tag>About Medicules Shop</Tag></div>
            <p className="text-2xl font-medium leading-tight tracking-tight sm:text-4xl">
              Built into the Medicules pharmacy you already run, <span className="text-neutral-400">your store shares the same stock, prices and patients — so selling online is one more tab, not another system.</span>
            </p>
          </div>

          <div className="mt-10 grid gap-3 md:grid-cols-3">
            <div className="flex flex-col justify-between rounded-[24px] bg-neutral-50 p-6">
              <Compass size={24} />
              <p className="mt-10 text-sm leading-relaxed">
                Open a store at <b>{SHOP_HOST}/your-pharmacy</b> with your cover photo and colours. Customers order, pay and track — you confirm, dispatch and get paid.
              </p>
              <div className="mt-5 flex flex-wrap gap-4 text-[11px] leading-tight text-neutral-600">
                <span className="flex items-center gap-1.5"><CreditCard size={14} /> Paid<br />upfront</span>
                <span className="flex items-center gap-1.5"><Clock size={14} /> Live<br />orders</span>
                <span className="flex items-center gap-1.5"><Sun size={14} /> Light &amp;<br />dark themes</span>
              </div>
              <div className="mt-6"><Cta label="Get started" /></div>
            </div>
            <div className="relative min-h-[320px] overflow-hidden rounded-[24px]" style={{ background: "linear-gradient(180deg,#7fb2e5 0%,#f0a35e 55%,#b4471c 100%)" }}>
              <div className="p-6 text-2xl font-medium text-white">Store preview</div>
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-center pb-14" aria-hidden>
                <div className="scale-[1.6]"><DrugArt name="Amoxicillin" form="capsule" bare /></div>
              </div>
            </div>
            <div className="flex flex-col justify-between rounded-[24px] bg-neutral-50 p-6">
              <div className="relative mx-auto mt-4 h-40 w-56" aria-hidden>
                {STRIP.slice(0, 3).map(([n, f, bg], i) => (
                  <div key={n} className="absolute top-4 flex h-28 w-24 items-center justify-center overflow-hidden rounded-xl shadow-lg ring-4 ring-white"
                    style={{ background: bg, left: `${i * 56}px`, transform: `rotate(${(i - 1) * 12}deg) translateY(${i === 1 ? -10 : 0}px)` }}>
                    <div className="scale-75"><DrugArt name={n} form={f} bare /></div>
                  </div>
                ))}
              </div>
              <p className="mt-8 text-sm">Every product gets its own page, Google listing and share picture — ready for WhatsApp, Facebook and X.</p>
            </div>
          </div>

          <div className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-8 pb-4 text-center sm:grid-cols-4">
            {[["Free", "to set up"], ["100%", "paid upfront"], ["3", "ways to pay"], ["24/7", "store open"]].map(([v, l]) => (
              <div key={l}><div className="text-4xl font-medium tracking-tight sm:text-5xl">{v}</div><div className="mt-1 text-sm text-neutral-500">{l}</div></div>
            ))}
          </div>
        </div>
      </section>

      {/* ── why: split header + bento ── */}
      <section id="why" className="mx-auto max-w-7xl scroll-mt-24 px-3 pt-16 sm:px-8 sm:pt-20">
        <div className="rounded-[32px] bg-white p-5 sm:p-10">
          <Tag>Why choose us</Tag>
          <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-4xl font-medium leading-[1.05] tracking-tight sm:text-6xl">Why pharmacies<br />choose Medicules</h2>
            <p className="max-w-xs text-sm text-neutral-600">Every order is paid, tracked and tied to your stock — no unpaid carts, no lost riders.</p>
          </div>
          <div className="mt-10 grid gap-3 md:grid-cols-[1.15fr_1fr_1fr]">
            <div className="relative flex min-h-[300px] flex-col justify-end overflow-hidden rounded-[24px] bg-neutral-50 p-6">
              <div className="absolute inset-0 opacity-70" style={{ backgroundImage: "radial-gradient(#cfcfcf 1.2px, transparent 1.3px)", backgroundSize: "10px 10px", maskImage: "radial-gradient(70% 55% at 50% 30%, #000 40%, transparent 75%)", WebkitMaskImage: "radial-gradient(70% 55% at 50% 30%, #000 40%, transparent 75%)" }} aria-hidden />
              <h3 className="relative text-lg font-medium">Patients buy with their ID</h3>
              <p className="relative mt-1 text-sm text-neutral-600">Your patients enter their patient ID and phone; the order lands on their record.</p>
            </div>
            <div className="grid gap-3">
              <div className="rounded-[24px] bg-neutral-50 p-6">
                <h3 className="flex items-center gap-2 text-lg font-medium"><ShieldCheck size={18} /> Stock &amp; prescriptions</h3>
                <p className="mt-6 text-sm text-neutral-600">Prices and stock come from your pharmacy. Rx items are flagged before you confirm.</p>
              </div>
              <div className="rounded-[24px] bg-neutral-50 p-6">
                <h3 className="flex items-center gap-2 text-lg font-medium"><Bike size={18} /> Delivery &amp; Pickars</h3>
                <div className="mt-3 flex -space-x-2">
                  {STRIP.slice(0, 5).map(([n, , bg]) => <span key={n} className="h-7 w-7 rounded-full ring-2 ring-white" style={{ background: bg }} />)}
                </div>
                <p className="mt-3 text-sm text-neutral-600">Dispatch with your own riders today. Pickars delivery is coming soon for Port Harcourt.</p>
              </div>
            </div>
            <a href={START} className="group relative flex min-h-[300px] flex-col justify-end overflow-hidden rounded-[24px] p-6 text-white" style={{ background: "linear-gradient(180deg,#e9b98a 0%,#a0522d 50%,#2a120a 100%)" }}>
              <div className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 scale-[1.8]" aria-hidden><DrugArt name="Insulin" form="injection" bare /></div>
              <div className="relative flex items-end justify-between gap-3">
                <span className="text-lg leading-tight">Open your<br />store today.</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-neutral-900 transition group-hover:rotate-45"><ArrowUpRight size={16} /></span>
              </div>
            </a>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="mx-auto grid max-w-7xl scroll-mt-24 gap-8 px-5 pb-20 pt-16 sm:pt-20 sm:px-8 md:grid-cols-[1fr_1.6fr]">
        <div>
          <Tag>FAQ</Tag>
          <h2 className="mt-4 text-4xl font-medium tracking-tight">Questions,<br /><span className="text-neutral-400">answered.</span></h2>
        </div>
        <div className="space-y-2">
          {FAQ.map(([q, a], i) => (
            <details key={q} className="group rounded-[20px] bg-white px-5 py-4 [&_summary::-webkit-details-marker]:hidden" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium">
                {q}
                <Plus size={16} className="shrink-0 transition group-open:rotate-45" />
              </summary>
              <p className="mt-2 text-sm text-neutral-500">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ── closing ── */}
      <section className="px-3 pb-6 sm:px-8">
        <div className="relative mx-auto flex max-w-7xl flex-col items-start gap-6 overflow-hidden rounded-[32px] bg-[#120d09] p-8 text-white sm:p-12 md:flex-row md:items-center md:justify-between">
          <div className="absolute inset-0" style={{ background: "radial-gradient(60% 120% at 90% 50%, #6b3a1c, transparent 70%)" }} aria-hidden />
          <h2 className="relative text-3xl font-medium tracking-tight sm:text-5xl">Ready to sell online?<br /><span className="text-white/50">Start in minutes.</span></h2>
          <div className="relative"><Cta light /></div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-8 py-8 text-xs text-neutral-500">
        <span>© Medicules</span>
        <a href={SITE_URL} className="hover:text-neutral-800">medicules.com</a>
      </footer>
    </main>
  );
}
