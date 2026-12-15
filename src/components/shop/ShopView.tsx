"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  Truck,
  Building2,
  Menu,
  Check,
  ShieldCheck,
  Lock,
  Moon,
  Sun,
  ChevronLeft,
  ArrowRight,
  Bike,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  Phone,
  Plus,
  Search,
  Send,
  ShoppingBag,
  X,
} from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import { API_CONFIG } from "@/api/config";
import { ProductPack } from "@/components/shop/ProductPack";
import { ShareButton } from "@/components/shop/ShareButton";
import { DAY, getCookie, getJsonCookie, removeCookie, setCookie, setJsonCookie } from "@/utils/cookies";
import { DashboardLanguageToggle } from "@/i18n/dashboard-provider";
import { useLocale } from "@/i18n/provider";

/* Public pharmacy storefront — no login. Clean product-grid layout:
   floating nav over a hero, big title, category rail, product cards, recommendations,
   dark call-to-action with order tracking, footer, cart drawer and a chat with the pharmacist. */

type Product = { id: string; name: string; genericName: string; brandName?: string; strength?: string; form?: string; category?: string; requiresPrescription: boolean; price: number; available: boolean; lowStock: boolean; image?: string; description?: string };
type StoreInfo = {
  name: string;
  tagline?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  openingHours?: string;
  pickup: boolean;
  delivery: boolean;
  deliveryFee: number;
  deliveryAreas?: string;
  bannerUrl?: string;
  accentColor?: string;
  themeMode?: "light" | "dark";
  about?: string;
  contacts?: { emails: string[]; phones: string[]; addresses: string[] };
  paymentsReady?: boolean;
  logoUrl?: string;
};
type ChatMsg = { from: "customer" | "store"; body: string; at: string; authorName?: string };

const naira = (n: number) => `₦${Math.round(n).toLocaleString()}`;
const http = axios.create({ baseURL: `${API_CONFIG.BASE_URL}/store`, timeout: 20_000 });
const errText = (e: any, f: string) => e?.response?.data?.message || f;
const PER_PAGE = 9;

const STATUS_TEXT: Record<string, string> = {
  pending_payment: "Waiting for payment — it becomes an order once paid",
  new: "Paid — the pharmacy will confirm shortly",
  confirmed: "Confirmed — being prepared",
  ready: "Ready for pickup",
  out_for_delivery: "Out for delivery",
  completed: "Completed — thank you!",
  cancelled: "Cancelled — call the pharmacy for help",
};

/* Dark storefront theme: remaps the light palette inside .shop-dark (scoped, so the rest of the app is untouched). */
const SHOP_THEME_CSS = `
.shop-root{overflow-x:clip}
.shop-root .overflow-x-auto{scrollbar-width:none}.shop-root .overflow-x-auto::-webkit-scrollbar{display:none}
@media (max-width:400px){.shop-root h3{font-size:13px}.shop-root .grid-cols-2>div>.grid-cols-2{grid-template-columns:1fr}}
.shop-dark{background:#0b0b0c!important;color:#f4f4f5!important;color-scheme:dark}
.shop-dark .bg-white,.shop-dark .bg-white\\/95,.shop-dark .bg-white\\/90{background-color:#18181b!important}
.shop-dark .bg-\\[\\#efefef\\],.shop-dark .bg-\\[\\#f4f4f4\\],.shop-dark .bg-\\[\\#f3f3f3\\].shop-root,.shop-dark.bg-\\[\\#f3f3f3\\],.shop-dark .bg-\\[\\#fafafa\\]{background-color:#0b0b0c!important}
.shop-dark .bg-\\[\\#f3f3f3\\]{background-color:#161618!important}
.shop-dark .text-neutral-400{color:#8b8b93!important}
.shop-dark .bg-neutral-50,.shop-dark .bg-neutral-100{background-color:#27272a!important}
.shop-dark .hover\\:bg-neutral-50:hover,.shop-dark .hover\\:bg-neutral-100:hover,.shop-dark .hover\\:bg-neutral-200:hover{background-color:#3f3f46!important}
.shop-dark .text-neutral-900,.shop-dark .text-neutral-800,.shop-dark .text-neutral-700{color:#f4f4f5!important}
.shop-dark .text-neutral-600,.shop-dark .text-neutral-500{color:#a1a1aa!important}
.shop-dark .border-neutral-100,.shop-dark .border-neutral-200,.shop-dark .border-neutral-300{border-color:#2e2e33!important}
.shop-dark .divide-neutral-100>*+*{border-color:#2e2e33!important}
.shop-dark input,.shop-dark textarea,.shop-dark select{background-color:transparent;color:#f4f4f5}
.shop-dark input::placeholder,.shop-dark textarea::placeholder{color:#71717a}
.shop-root .bg-neutral-900{background-color:var(--accent)!important}
.shop-root .border-neutral-900{border-color:var(--accent)!important}
`;

export function ShopView({ slug, productId }: { slug: string; productId?: string }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const locale = useLocale();
  const isFr = locale === "fr";
  // on shop.medicules.com the URL is /<slug>/…, on the main site it is /shop/<slug>/…
  const base = pathname.startsWith("/shop/") ? `/shop/${slug}` : `/${slug}`;
  const openProduct = (p: Product) => router.push(`${base}/${p.id}`);
  const [store, setStore] = useState<StoreInfo | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [qInput, setQInput] = useState("");
  const [cat, setCat] = useState("");
  const [filter, setFilter] = useState<"" | "instock" | "otc" | "few">("");
  const [page, setPage] = useState(1); // how many rows of PER_PAGE are shown ("Show more")
  const [sort, setSort] = useState<"popular" | "price-asc" | "price-desc" | "name">("popular");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (store?.paymentsReady === false) setCart({});
  }, [store?.paymentsReady]);
  // light / dark: the visitor's own choice (cookie) wins over the store's default
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);
  useEffect(() => {
    const saved = getCookie("shop-theme");
    if (saved === "light" || saved === "dark") setTheme(saved);
  }, []);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [checkout, setCheckout] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "", note: "", fulfilment: "pickup" as "pickup" | "delivery" });
  // returning patients: patient ID + phone on file → details filled in and the order linked to their record
  const [asPatient, setAsPatient] = useState(false);
  const [pid, setPid] = useState("");
  const [verified, setVerified] = useState<{ patientId: string; name: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [pidError, setPidError] = useState<string | null>(null);
  async function findPatient() {
    if (pid.trim().length < 2) return setPidError("Enter your patient ID");
    if (!/^\+?[0-9 ]{7,16}$/.test(form.phone.trim())) return setPidError("Enter the phone number you gave the clinic");
    setChecking(true);
    setPidError(null);
    try {
      const r = await http.post(`/${encodeURIComponent(slug)}/patient-lookup`, { patientId: pid.trim(), phone: form.phone.trim() });
      setVerified({ patientId: r.data.patientId, name: r.data.name });
      setForm((f) => ({ ...f, name: r.data.name, address: f.address || r.data.address || "" }));
    } catch (e) {
      setVerified(null);
      setPidError(errText(e, "We couldn't find you"));
    } finally {
      setChecking(false);
    }
  }
  const [placing, setPlacing] = useState(false);
  const [placed, setPlaced] = useState<{ orderNumber: string; trackingCode: string; total: number; needsPrescription: boolean; paid?: boolean } | null>(null);
  const [payNote, setPayNote] = useState<string | null>(null);
  const [trackCode, setTrackCode] = useState("");
  const [tracked, setTracked] = useState<any>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    http
      .get(`/${encodeURIComponent(slug)}`)
      .then((r) => {
        setStore(r.data.store);
        setProducts(r.data.products);
        setForm((f) => ({ ...f, fulfilment: r.data.store.pickup ? "pickup" : "delivery" }));
      })
      .catch((e) => setError(errText(e, "This store is not available")));
    try {
      setCart(getJsonCookie<Record<string, number>>(`shop:${slug}`) || {});
    } catch {}
  }, [slug]);

  useEffect(() => {
    if (Object.keys(cart).length) setJsonCookie(`shop:${slug}`, cart, { maxAge: 30 * DAY });
    else removeCookie(`shop:${slug}`);
  }, [cart, slug]);

  const cats = useMemo(() => {
    const m = new Map<string, number>();
    products.forEach((p) => p.category && m.set(p.category, (m.get(p.category) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [products]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return products.filter(
      (p) =>
        (!cat || p.category === cat) &&
        (!t || [p.name, p.genericName, p.category].some((x) => x?.toLowerCase().includes(t))) &&
        (filter !== "instock" || p.available) &&
        (filter !== "otc" || !p.requiresPrescription) &&
        (filter !== "few" || p.lowStock),
    );
  }, [products, q, cat, filter]);
  useEffect(() => setPage(1), [q, cat, filter, sort]);
  const sorted = useMemo(() => {
    const a = [...shown];
    if (sort === "price-asc") a.sort((x, y) => x.price - y.price);
    else if (sort === "price-desc") a.sort((x, y) => y.price - x.price);
    else if (sort === "name") a.sort((x, y) => x.name.localeCompare(y.name));
    else a.sort((x, y) => Number(y.available) - Number(x.available));
    return a;
  }, [shown, sort]);
  const pageRows = sorted.slice(0, page * PER_PAGE);
  const hasMore = sorted.length > pageRows.length;

  const lines = products.filter((p) => cart[p.id] > 0).map((p) => ({ ...p, qty: cart[p.id] }));
  const count = lines.reduce((t, l) => t + l.qty, 0);
  const subtotal = lines.reduce((t, l) => t + l.qty * l.price, 0);
  const fee = form.fulfilment === "delivery" ? store?.deliveryFee ?? 0 : 0;
  const add = (id: string, d: number) => store?.paymentsReady !== false && setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(100, (c[id] ?? 0) + d)) }));
  const buyNow = (id: string) => {
    if (!cart[id]) add(id, 1);
    setCheckout(true);
  };

  async function place() {
    if (form.name.trim().length < 2) return setError("Enter your name");
    if (!/^\+?[0-9 ]{7,16}$/.test(form.phone.trim())) return setError("Enter a valid phone number");
    if (form.fulfilment === "delivery" && !form.address.trim()) return setError("Enter your delivery address");
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError("Enter a valid email, or leave it empty");
    setError(null);
    setPlacing(true);
    try {
      const r = await http.post(`/${encodeURIComponent(slug)}/orders`, {
        customer: { name: form.name, phone: form.phone, address: form.address || undefined },
        ...(verified ? { patientId: verified.patientId } : {}),
        fulfilment: form.fulfilment,
        items: lines.map((l) => ({ productId: l.id, qty: l.qty })),
        note: form.note || undefined,
        email: form.email.trim() || undefined,
        returnUrl: payReturnUrl(),
      });
      // the cart stays until Paystack confirms payment; then it becomes an order
      window.location.assign(r.data.authorizationUrl);
    } catch (e) {
      setError(errText(e, "Could not place the order"));
    } finally {
      setPlacing(false);
    }
  }

  /** Paystack brings the buyer back here with ?reference=… */
  function payReturnUrl() {
    return `${window.location.origin}${window.location.pathname}?paid=1`;
  }

  async function payNow(code: string) {
    try {
      const r = await http.post(`/${encodeURIComponent(slug)}/orders/${encodeURIComponent(code)}/pay`, { returnUrl: payReturnUrl() });
      window.location.assign(r.data.authorizationUrl);
    } catch (e) {
      setError(errText(e, "Could not start the payment"));
    }
  }

  // back from Paystack: confirm the payment with the server before showing it as an order
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const reference = sp.get("reference") || sp.get("trxref");
    const t = sp.get("track"); // links in order emails
    if (t && /^[A-Za-z0-9]{6,12}$/.test(t)) {
      setTrackCode(t.toUpperCase());
      void track(t.toUpperCase()).then(() => document.getElementById("track")?.scrollIntoView({ behavior: "smooth" }));
    }
    if (!reference) return;
    window.history.replaceState(null, "", window.location.pathname);
    setPayNote("Confirming your payment...");
    http
      .post(`/${encodeURIComponent(slug)}/payments/verify`, { reference })
      .then((r) => {
        setPlaced(r.data);
        if (r.data.paid) {
          setCart({});
          setPayNote(null);
        } else setPayNote("Payment not completed. Your items are still in your cart — pay to place the order.");
      })
      .catch((e) => setPayNote(errText(e, "We couldn't confirm the payment yet. If you were charged, track your order in a minute.")));
  }, [slug]);

  async function track(code = trackCode) {
    if (!code.trim()) return;
    try {
      const r = await http.get(`/${encodeURIComponent(slug)}/orders/${encodeURIComponent(code.trim())}`);
      setTracked(r.data);
      setError(null);
    } catch (e) {
      setTracked(null);
      setError(errText(e, "No order with that code"));
    }
  }

  if (!store)
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-100 p-6 text-center text-neutral-700">
        {error ? <p>{error}</p> : <Loader2 className="animate-spin opacity-50" />}
      </div>
    );

  const accent = store.accentColor || "#111111";
  const contactPhones = store.contacts?.phones?.length ? store.contacts.phones : store.phone ? [store.phone] : [];
  const contactAddresses = store.contacts?.addresses?.length ? store.contacts.addresses : store.address ? [store.address] : [];
  const pill = "rounded-full border border-neutral-200 bg-white px-3 py-1 text-[11px] font-medium text-neutral-700";

  return (
    <div className={`shop-root min-h-screen bg-[#fafafa] text-neutral-900 ${(theme ?? store.themeMode) === "dark" ? "shop-dark" : ""}`} style={{ ["--accent" as string]: accent }}>
      <style>{SHOP_THEME_CSS}</style>
      {/* ── header ─────────────────────────────────────── */}
      <header className="sticky top-0 z-30 w-full border-b border-neutral-200/70 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:h-[72px] sm:px-10">
          <a href={base} className="flex min-w-0 items-center gap-2">
            {store.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={store.logoUrl} alt={`${store.name} logo`} className="h-9 w-9 shrink-0 rounded-lg border border-neutral-100 bg-white object-contain p-0.5" />
            ) : (
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white" style={{ background: accent }}><Building2 size={18} /></span>
            )}
            <span className="truncate text-[15px] font-semibold tracking-tight">{store.name}</span>
          </a>
          <nav className="mx-auto hidden items-center gap-7 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-700 xl:gap-9 lg:flex">
            <a href={productId ? base : "#products"} className="hover:opacity-60">Shop</a>
            {cats.slice(0, 2).map(([c]) => (
              <button key={c} onClick={() => { setCat(c); gridRef.current?.scrollIntoView({ behavior: "smooth" }); }} className="uppercase tracking-[0.14em] hover:opacity-60">{c}</button>
            ))}
            <a href="#track" className="hover:opacity-60">Track order</a>
            <a href="#contact" className="hover:opacity-60">Contact</a>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2 lg:ml-0">
            <div className="hidden sm:block">
              <DashboardLanguageToggle />
            </div>
            <button
              onClick={() => {
                const next = (theme ?? store.themeMode) === "dark" ? "light" : "dark";
                setTheme(next);
                setCookie("shop-theme", next, { category: "preferences" });
              }}
              className="grid h-9 w-9 place-items-center rounded-lg border border-neutral-200 hover:bg-neutral-100"
              aria-label={(theme ?? store.themeMode) === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={(theme ?? store.themeMode) === "dark" ? "Light mode" : "Dark mode"}
            >
              {(theme ?? store.themeMode) === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button onClick={() => { setSearchOpen((o) => !o); setMenuOpen(false); }} className="grid h-9 w-9 place-items-center rounded-lg border border-neutral-200 hover:bg-neutral-100" aria-label="Search" title="Search">
              <Search size={15} />
            </button>
            {store.paymentsReady !== false && (
              <button onClick={() => setCheckout(true)} className="relative flex h-9 items-center gap-2 rounded-lg bg-neutral-900 px-3 text-xs font-semibold text-white hover:opacity-90" aria-label={`Open cart, ${count} item${count === 1 ? "" : "s"}`}>
                <ShoppingBag size={15} /><span className="hidden sm:inline">Cart</span>
                {count > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[10px] font-bold text-neutral-900">{count}</span>}
              </button>
            )}
            <button onClick={() => { setMenuOpen((o) => !o); setSearchOpen(false); }} className="grid h-9 w-9 place-items-center rounded-lg border border-neutral-200 hover:bg-neutral-100 lg:hidden" aria-label="Menu" aria-expanded={menuOpen}>
              {menuOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav className="mx-auto flex max-w-6xl flex-col border-t border-neutral-100 px-4 py-2 text-sm font-medium sm:px-10 lg:hidden">
            <a href={productId ? base : "#products"} onClick={() => setMenuOpen(false)} className="py-3">Shop all</a>
            {cats.slice(0, 4).map(([c]) => (
              <button key={c} onClick={() => { setCat(c); setMenuOpen(false); gridRef.current?.scrollIntoView({ behavior: "smooth" }); }} className="py-3 text-left capitalize">{c}</button>
            ))}
            <a href="#track" onClick={() => setMenuOpen(false)} className="py-3">Track order</a>
            <a href="#contact" onClick={() => setMenuOpen(false)} className="py-3">Contact</a>
            <div className="py-2 sm:hidden">
              <DashboardLanguageToggle />
            </div>
          </nav>
        )}
        {searchOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setQ(qInput);
              setSearchOpen(false);
              if (productId) router.push(`${base}#products`);
              gridRef.current?.scrollIntoView({ behavior: "smooth" });
            }}
            className="mx-auto flex max-w-6xl items-center gap-3 border-t border-neutral-100 px-4 py-3 sm:px-10"
          >
            <Search size={16} className="text-neutral-400" />
            <input autoFocus value={qInput} onChange={(e) => { setQInput(e.target.value); if (!e.target.value) setQ(""); }} placeholder={isFr ? `Rechercher dans ${store.name}` : `Search ${store.name}`} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
            <button className="rounded-lg bg-neutral-900 px-4 py-2 text-xs font-medium text-white">Search</button>
          </form>
        )}
      </header>
      <div className="mx-auto max-w-6xl space-y-3 pb-10 pt-3 sm:space-y-4 sm:pt-4">

        {store.paymentsReady === false && (
          <div className="mx-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:mx-10">
            {store.name} {isFr ? "n'accepte pas encore les commandes en ligne. Vous pouvez parcourir le catalogue ou contacter la pharmacie pour commander." : "isn't taking online orders yet. You can browse, or contact the pharmacy to order."}
          </div>
        )}
        {payNote && (
          <div className="mx-3 flex flex-wrap items-center gap-3 rounded-[28px] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:mx-0 sm:p-5">
            <span className="min-w-0 flex-1">{payNote}</span>
            {placed && !placed.paid && (
              <button onClick={() => payNow(placed.trackingCode)} className="rounded-full px-4 py-2 text-xs font-semibold text-white" style={{ background: store.accentColor || "#111" }}>{isFr ? `Payer ${naira(placed.total)} maintenant` : `Pay ${naira(placed.total)} now`}</button>
            )}
          </div>
        )}
        {placed?.paid && (
          <div className="mx-3 rounded-[28px] border border-green-200 bg-green-50 p-4 sm:mx-0 sm:p-5">
            <div className="flex items-center gap-2 font-semibold text-green-700"><CheckCircle2 size={18} /> {isFr ? `Payé — commande ${placed.orderNumber} confirmée (${naira(placed.total)})` : `Paid — order ${placed.orderNumber} placed (${naira(placed.total)})`}</div>
            <p className="mt-1 text-sm text-green-800">
              {isFr ? "Conservez votre code de suivi : " : "Keep your tracking code: "}<b className="font-mono">{placed.trackingCode}</b>{isFr ? ". La pharmacie va confirmer et expédier votre commande." : ". The pharmacy will confirm and send it out."}
              {placed.needsPrescription ? (isFr ? " Certains articles nécessitent une ordonnance — préparez-la." : " Some items need a prescription — have it ready.") : ""}
            </p>
            <button className="mt-2 text-sm font-semibold text-green-700 underline" onClick={() => { setTrackCode(placed.trackingCode); void track(placed.trackingCode); document.getElementById("track")?.scrollIntoView({ behavior: "smooth" }); }}>
              Track this order
            </button>
          </div>
        )}

        {productId ? (
          (() => {
            const p = products.find((x) => x.id === productId);
            if (!p)
              return (
                <section className="mx-3 rounded-[28px] bg-white p-10 text-center sm:mx-0">
                  <h1 className="text-xl font-semibold">This product isn&apos;t available</h1>
                  <p className="mt-1 text-sm text-neutral-500">It may have been removed from the store.</p>
                  <a href={base} className="mt-4 inline-block rounded-full px-5 py-2.5 text-sm font-semibold text-white" style={{ background: accent }}>Back to shop</a>
                </section>
              );
            return (
              <ProductDetail
                p={store.paymentsReady === false ? { ...p, available: false } : p}
                base={base}
                accent={accent}
                inCart={cart[p.id] ?? 0}
                onSet={(n) => { if (store.paymentsReady !== false) setCart((c) => ({ ...c, [p.id]: Math.max(0, Math.min(100, n)) })); }}
                onCheckout={() => setCheckout(true)}
                related={products.filter((x) => x.id !== p.id && x.category === p.category).slice(0, 4)}
                onOpen={openProduct}
              />
            );
          })()
        ) : (
          /* ── catalogue ── */
          <section id="products" ref={gridRef} className="scroll-mt-20 px-4 pb-14 pt-8 sm:px-10 sm:pt-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">{cat || (q ? (isFr ? `Résultats pour « ${q} »` : `Results for “${q}”`) : "All medicines")}</h1>
                {store.tagline && !q && !cat && <p className="mt-1 text-sm text-neutral-500">{store.tagline}</p>}
              </div>
              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-neutral-400">
                <button onClick={() => { setCat(""); setQ(""); setQInput(""); }} className="text-neutral-600 hover:text-neutral-900">Home</button>
                <span>›</span>
                <span className={cat ? "" : "text-neutral-900"}>Shop</span>
                {cat && (<><span>›</span><span className="text-neutral-900">{cat}</span></>)}
              </nav>
            </div>

            <div className="mt-6 flex items-center justify-between gap-3">
              <button onClick={() => setFiltersOpen((o) => !o)} className="flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-xs font-medium text-white">
                {filtersOpen ? <X size={12} /> : <Plus size={12} />} Filter{cat || filter ? " (on)" : ""}
              </button>
              <label className="flex items-center gap-1.5 text-xs text-neutral-400">
                Sort by:
                <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="cursor-pointer bg-transparent pr-1 font-medium text-neutral-900 outline-none">
                  <option value="popular">Popular</option>
                  <option value="price-asc">Price: low to high</option>
                  <option value="price-desc">Price: high to low</option>
                  <option value="name">Name</option>
                </select>
              </label>
            </div>

            {filtersOpen && (
              <div className="mt-4 grid gap-6 rounded-xl border border-neutral-200 p-5 text-sm sm:grid-cols-[2fr_1fr]">
                <div>
                  <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-500">Category</p>
                  <div className="flex flex-wrap gap-2">
                    {[["", `All (${products.length})`], ...cats.map(([c, n]) => [c, `${c} (${n})`])].map(([k, l]) => (
                      <button key={k || "all"} onClick={() => setCat(k)} className={`rounded-lg border px-3 py-1.5 text-xs ${cat === k ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 hover:border-neutral-900"}`}>{l}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-500">Show only</p>
                  <div className="flex flex-wrap gap-2">
                    {([["instock", "In stock"], ["otc", "No prescription"], ["few", "Few left"]] as const).map(([k, l]) => (
                      <button key={k} onClick={() => setFilter(filter === k ? "" : k)} className={`rounded-lg border px-3 py-1.5 text-xs ${filter === k ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 hover:border-neutral-900"}`}>{l}</button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {pageRows.length === 0 ? (
              <p className="py-24 text-center text-sm text-neutral-500">No products match.</p>
            ) : (
              <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 lg:grid-cols-3">
                {pageRows.map((p) => (
                  <ProductCard key={p.id} p={p} accent={accent} pill={pill} onAdd={() => add(p.id, 1)} onBuy={() => buyNow(p.id)} onOpen={() => openProduct(p)} inCart={cart[p.id] ?? 0} canBuy={store.paymentsReady !== false} />
                ))}
              </div>
            )}

            {hasMore && (
              <div className="mt-14 flex justify-center">
                <button onClick={() => setPage(page + 1)} className="flex items-center gap-2 rounded-lg border border-neutral-900 px-5 py-2 text-xs font-medium hover:bg-neutral-900 hover:text-white">
                  Show more <ChevronDown size={12} className="-rotate-90" />
                </button>
              </div>
            )}
          </section>
        )}

        {/* ── order tracking + store promises ──────────────── */}
        <section id="track" className="mx-3 scroll-mt-24 space-y-3 sm:mx-0">
          <div className="relative overflow-hidden rounded-2xl p-6 text-white sm:p-10" style={{ background: accent }}>
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-white/10" />
            <div className="relative max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]"><Truck size={13} /> Order tracking</span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Already ordered? Track it here.</h2>
              <p className="mt-1 text-sm text-white/80">Enter the tracking code from your receipt or SMS.</p>
              <form onSubmit={(e) => { e.preventDefault(); void track(); }} className="mt-5 flex max-w-md items-center gap-2 rounded-xl bg-white p-1.5 pl-4 shadow-lg">
                <input value={trackCode} onChange={(e) => setTrackCode(e.target.value.toUpperCase())} placeholder="Tracking code, e.g., 3F9A1C2B7D" className="min-w-0 flex-1 bg-transparent text-sm text-neutral-900 outline-none" />
                <button className="rounded-lg bg-neutral-900 px-5 py-2 text-xs font-semibold text-white">Track</button>
              </form>
              {tracked && (
                <div className="mt-3 max-w-md rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-sm">
                  <div className="font-semibold">{tracked.orderNumber} · {naira(tracked.total)}</div>
                  <div className={tracked.status === "cancelled" ? "text-red-600" : tracked.status === "pending_payment" ? "text-amber-600" : "text-green-700"}>{STATUS_TEXT[tracked.status] ?? tracked.status}</div>
                  {tracked.status === "out_for_delivery" && tracked.dispatch?.riderName && (
                    <div className="mt-2 rounded-lg bg-white p-2 text-xs">
                      Rider: <b>{tracked.dispatch.riderName}</b>{tracked.dispatch.vehicle ? ` · ${tracked.dispatch.vehicle}` : ""}{tracked.dispatch.plateNumber ? ` (${tracked.dispatch.plateNumber})` : ""}
                      {tracked.dispatch.riderPhone && <a href={`tel:${tracked.dispatch.riderPhone}`} className="ml-1 font-semibold underline">Call {tracked.dispatch.riderPhone}</a>}
                    </div>
                  )}
                  {tracked.status === "pending_payment" && (
                    <button onClick={() => payNow(trackCode.trim())} className="mt-2 rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white">Pay now</button>
                  )}
                </div>
              )}
              {error && !checkout && <p className="mt-2 text-sm text-white">{error}</p>}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { icon: <ShieldCheck size={18} />, title: "Licensed pharmacy", text: "Genuine medicines only" },
              ...(store.pickup ? [{ icon: <Package size={18} />, title: "Free pickup", text: "Collect in store" }] : []),
              { icon: <Lock size={18} />, title: "Secure payment", text: "Card, transfer or USSD" },
            ].map((f) => (
              <div key={f.title} className="flex items-start gap-3 rounded-2xl border border-neutral-200 bg-white p-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: `${accent}14`, color: accent }}>{f.icon}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{f.title}</span>
                  <span className="block text-xs text-neutral-500">{f.text}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

      </div>

      {/* ── footer: full width, like the top bar ───────────── */}
      <footer id="contact" className="scroll-mt-24 w-full bg-neutral-950 text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              {store.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={store.logoUrl} alt="" className="h-9 w-9 rounded-lg bg-white object-contain p-0.5" />
              ) : (
                <span className="grid h-9 w-9 place-items-center rounded-lg text-white" style={{ background: accent }}><Building2 size={18} /></span>
              )}
              <span className="font-semibold">{store.name}</span>
            </div>
            {store.about && <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">{store.about}</p>}
            {store.openingHours && <p className="mt-4 flex items-center gap-2 text-sm text-white/70"><Clock size={15} /> {store.openingHours}</p>}
            <div className="mt-5 flex gap-2">
              {contactPhones[0] && <a href={`tel:${contactPhones[0].replace(/\s/g, "")}`} aria-label="Call" className="grid h-9 w-9 place-items-center rounded-lg border border-white/15 hover:bg-white/10"><Phone size={15} /></a>}
              {store.whatsapp && <a href={`https://wa.me/${store.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="grid h-9 w-9 place-items-center rounded-lg border border-white/15 hover:bg-white/10"><MessageCircle size={15} /></a>}
              {store.contacts?.emails?.[0] && <a href={`mailto:${store.contacts.emails[0]}`} aria-label="Email" className="grid h-9 w-9 place-items-center rounded-lg border border-white/15 hover:bg-white/10"><Mail size={15} /></a>}
              <button onClick={() => window.dispatchEvent(new Event("shop:open-chat"))} aria-label="Chat" className="grid h-9 w-9 place-items-center rounded-lg border border-white/15 hover:bg-white/10"><Send size={14} /></button>
            </div>
            <ShareButton className="mt-4 [&>button]:bg-white/10 [&>button]:text-white" url={typeof window !== "undefined" ? window.location.origin + base : ""} title={store.name} text={`${store.name} — order medicines online:`} accent={accent} label="Share this store" />
          </div>
          <div>
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50">Visit us</p>
            {contactAddresses.length ? (
              <ul className="space-y-2">
                {contactAddresses.map((a) => (
                  <li key={a}><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}`} target="_blank" rel="noreferrer" className="flex gap-2 text-sm text-white/70 hover:text-white"><MapPin size={15} className="mt-0.5 shrink-0" />{a}</a></li>
                ))}
              </ul>
            ) : <p className="text-sm text-white/40">Ask us for directions.</p>}
          </div>
          <div>
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50">Call us</p>
            {contactPhones.length ? (
              <ul className="space-y-2">
                {contactPhones.map((ph) => <li key={ph}><a href={`tel:${ph.replace(/\s/g, "")}`} className="flex items-center gap-2 text-sm text-white/70 hover:text-white"><Phone size={14} />{ph}</a></li>)}
              </ul>
            ) : <p className="text-sm text-white/40">Chat with us instead.</p>}
          </div>
          <div>
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50">Email us</p>
            {store.contacts?.emails?.length ? (
              <ul className="space-y-2">
                {store.contacts.emails.map((em) => <li key={em}><a href={`mailto:${em}`} className="flex items-center gap-2 break-all text-sm text-white/70 hover:text-white"><Mail size={14} className="shrink-0" />{em}</a></li>)}
              </ul>
            ) : <button onClick={() => window.dispatchEvent(new Event("shop:open-chat"))} className="text-left text-sm text-white/70 hover:text-white">Chat with us instead.</button>}
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-white/50 sm:px-10">
            <span>© {new Date().getFullYear()} {store.name}. {isFr ? "Tous droits réservés." : "All rights reserved."}</span>
            <span className="flex flex-wrap gap-5">
              <a href="#track" className="hover:text-white">Track order</a>
              <button onClick={() => window.dispatchEvent(new Event("shop:open-chat"))} className="hover:text-white">Ask a pharmacist</button>
              <span>Powered by Medicules</span>
            </span>
          </div>
        </div>
      </footer>

      {/* ── cart drawer ───────────────────────────────────── */}
      {checkout && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/30 backdrop-blur-md" onClick={() => setCheckout(false)}>
          <aside className="flex h-full w-full max-w-[440px] flex-col bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-neutral-100 px-6 py-5">
              <div>
                <h2 className="text-lg font-bold tracking-tight">Your cart</h2>
                <p className="text-xs text-neutral-500">{count === 0 ? "No items yet" : isFr ? `${count} article${count === 1 ? "" : "s"} · ${store.name}` : `${count} item${count === 1 ? "" : "s"} · ${store.name}`}</p>
              </div>
              <button onClick={() => setCheckout(false)} aria-label="Close cart" className="grid h-9 w-9 place-items-center rounded-lg border border-neutral-200 hover:border-neutral-900"><X size={15} /></button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {lines.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-8 text-center">
                  <div className="grid h-16 w-16 place-items-center rounded-2xl bg-[#f3f3f3]"><ShoppingBag size={22} className="text-neutral-400" /></div>
                  <p className="mt-4 font-semibold">Your cart is empty</p>
                  <p className="mt-1 text-sm text-neutral-500">Add medicines from the shop and they&apos;ll appear here.</p>
                  <button onClick={() => setCheckout(false)} className="mt-6 rounded-lg bg-neutral-900 px-5 py-2.5 text-xs font-medium text-white">Continue shopping</button>
                </div>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {/* items */}
                  <section className="px-6 py-5">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500">Items</h3>
                      <button onClick={() => setCart({})} className="text-xs text-neutral-500 underline-offset-2 hover:text-neutral-900 hover:underline">Clear cart</button>
                    </div>
                    <ul className="space-y-4">
                      {lines.map((l) => (
                        <li key={l.id} className="flex gap-4">
                          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#f3f3f3]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {l.image ? <img src={l.image} alt="" className="h-full w-full object-cover" /> : <ProductPack name={l.name} genericName={l.genericName} strength={l.strength} form={l.form} category={l.category} rx={l.requiresPrescription} />}
                          </div>
                          <div className="flex min-w-0 flex-1 flex-col">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium">{l.name}</p>
                                <p className="mt-0.5 text-xs text-neutral-500">
                                  {isFr ? `${naira(l.price)} l'unité` : `${naira(l.price)} each`}{l.form ? ` · ${l.form}` : ""}
                                  {l.requiresPrescription && <span className="ml-1.5 font-semibold text-red-600">Rx</span>}
                                </p>
                              </div>
                              <p className="shrink-0 text-sm font-semibold">{naira(l.price * l.qty)}</p>
                            </div>
                            <div className="mt-auto flex items-center justify-between pt-2">
                              <div className="flex items-center overflow-hidden rounded-lg border border-neutral-200">
                                <button onClick={() => add(l.id, -1)} className="grid h-8 w-8 place-items-center hover:bg-neutral-100" aria-label={`One less ${l.name}`}><Minus size={12} /></button>
                                <span className="w-8 text-center text-sm tabular-nums">{l.qty}</span>
                                <button onClick={() => add(l.id, 1)} className="grid h-8 w-8 place-items-center hover:bg-neutral-100" aria-label={`One more ${l.name}`}><Plus size={12} /></button>
                              </div>
                              <button onClick={() => setCart((c) => ({ ...c, [l.id]: 0 }))} className="text-xs text-neutral-500 hover:text-red-600">Remove</button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>

                  {/* how you get it */}
                  {(store.pickup || store.delivery) && (
                    <section className="px-6 py-5">
                      <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500">How you get it</h3>
                      <div className="grid grid-cols-2 gap-2">
                        {(["pickup", "delivery"] as const).filter((f) => (f === "pickup" ? store.pickup : store.delivery)).map((f) => {
                          const on = form.fulfilment === f;
                          return (
                            <button key={f} onClick={() => setForm({ ...form, fulfilment: f })} className={`rounded-xl border p-3 text-left transition ${on ? "border-neutral-900 ring-1 ring-neutral-900" : "border-neutral-200 hover:border-neutral-400"}`}>
                              <span className="flex items-center gap-2 text-sm font-semibold">{f === "pickup" ? <Package size={15} /> : <Bike size={15} />}{f === "pickup" ? "Pickup" : "Delivery"}</span>
                              <span className="mt-1 block text-xs text-neutral-500">{f === "pickup" ? "Collect at the pharmacy · Free" : store.deliveryFee ? (isFr ? `Livré chez vous · ${naira(store.deliveryFee)}` : `To your door · ${naira(store.deliveryFee)}`) : "To your door"}</span>
                            </button>
                          );
                        })}
                      </div>
                      {form.fulfilment === "delivery" && store.deliveryAreas && <p className="mt-2 text-xs text-neutral-500">{isFr ? "Zones de livraison : " : "Delivers to: "}{store.deliveryAreas}</p>}
                    </section>
                  )}

                  {/* details */}
                  <section className="space-y-3 px-6 py-5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500">Your details</h3>
                    <div className="rounded-xl bg-[#f6f6f6] p-3">
                      <label className="flex cursor-pointer items-start gap-3">
                        <span className="order-2">
                          <span className="block text-sm font-medium">I&apos;m a patient here</span>
                          <span className="block text-xs text-neutral-500">Fill in your details from your record and keep this order on file.</span>
                        </span>
                        <span className="relative order-1 mt-0.5 grid h-5 w-5 shrink-0 place-items-center">
                          <input
                            type="checkbox"
                            checked={asPatient}
                            onChange={(e) => { setAsPatient(e.target.checked); setVerified(null); setPidError(null); }}
                            className="peer h-5 w-5 cursor-pointer appearance-none rounded-md border-2 border-neutral-300 bg-white transition checked:border-[var(--accent)] checked:bg-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                          />
                          <Check size={13} strokeWidth={3} className="pointer-events-none absolute text-white opacity-0 transition peer-checked:opacity-100" />
                        </span>
                      </label>
                      {asPatient && (
                        verified ? (
                          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-green-50 px-3 py-2.5 text-sm text-green-800">
                            <span className="flex min-w-0 items-center gap-1.5 truncate"><CheckCircle2 size={15} /> {verified.name} · {verified.patientId}</span>
                            <button className="shrink-0 text-xs font-semibold underline" onClick={() => { setVerified(null); setPid(""); }}>Change</button>
                          </div>
                        ) : (
                          <div className="mt-3 space-y-2">
                            <div className="grid gap-2 sm:grid-cols-2">
                              <input value={pid} onChange={(e) => setPid(e.target.value.toUpperCase())} placeholder="Patient ID, e.g., MRN-0002" className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-neutral-900" />
                              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone on your file" inputMode="tel" className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-neutral-900" />
                            </div>
                            {pidError && <p className="text-xs text-red-600">{pidError}</p>}
                            <button onClick={findPatient} disabled={checking} className="w-full rounded-lg bg-neutral-900 py-2.5 text-xs font-medium text-white disabled:opacity-50">{checking ? "Checking..." : "Find my details"}</button>
                            <p className="text-[11px] text-neutral-500">Your patient ID is on your clinic card or receipt. We only show your details when the phone number matches our records.</p>
                          </div>
                        )
                      )}
                    </div>
                    <label className="block"><span className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500">Full name</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g., Ada Okafor" autoComplete="name" className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-neutral-900" /></label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block"><span className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500">Phone</span><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+234 803 000 0000" inputMode="tel" autoComplete="tel" className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-neutral-900" /></label>
                      <label className="block"><span className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500">Email <span className="normal-case tracking-normal text-neutral-400">(optional)</span></span><input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="For your receipt" type="email" inputMode="email" autoComplete="email" className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-neutral-900" /></label>
                    </div>
                    {form.fulfilment === "delivery" && (
                      <label className="block"><span className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500">Delivery address</span><textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="e.g., 5 Allen Avenue, Ikeja" rows={2} autoComplete="street-address" className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-neutral-900 resize-none" /></label>
                    )}
                    <label className="block"><span className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500">Note for the pharmacist <span className="normal-case tracking-normal text-neutral-400">(optional)</span></span><textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g., I have a prescription" rows={2} className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-neutral-900 resize-none" /></label>
                  </section>
                </div>
              )}
            </div>

            {lines.length > 0 && (
              <div className="border-t border-neutral-200 bg-white px-6 py-5">
                {lines.some((l) => l.requiresPrescription) && (
                  <p className="mb-3 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700"><ShieldCheck size={14} className="mt-px shrink-0" /> Some items need a prescription. Have it ready when you collect or receive your order.</p>
                )}
                <dl className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-neutral-500"><dt>{isFr ? `Sous-total (${count} article${count === 1 ? "" : "s"})` : `Subtotal (${count} item${count === 1 ? "" : "s"})`}</dt><dd className="tabular-nums">{naira(subtotal)}</dd></div>
                  <div className="flex justify-between text-neutral-500"><dt>{form.fulfilment === "delivery" ? "Delivery" : "Pickup"}</dt><dd className="tabular-nums">{fee > 0 ? naira(fee) : "Free"}</dd></div>
                  <div className="flex justify-between border-t border-neutral-100 pt-2 text-base font-bold"><dt>Total</dt><dd className="tabular-nums">{naira(subtotal + fee)}</dd></div>
                </dl>
                {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
                <button onClick={place} disabled={placing || store.paymentsReady === false} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60" style={{ background: accent }}>
                  {placing ? <Loader2 size={15} className="animate-spin" /> : <Lock size={14} />} {isFr ? `Payer ${naira(subtotal + fee)}` : `Pay ${naira(subtotal + fee)}`}
                </button>
                <p className="mt-2 text-center text-[11px] text-neutral-500">Secure payment by Paystack · card, bank transfer or USSD. Your order goes to the pharmacy once paid.</p>
              </div>
            )}
          </aside>
        </div>
      )}


      <ShopChat slug={slug} storeName={store.name} accent={accent} />
    </div>
  );
}

function ProductArt({ p, size = 1 }: { p: Product; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return p.image ? <img src={p.image} alt={p.name} className="h-full w-full object-cover" loading="lazy" /> : <ProductPack name={p.name} genericName={p.genericName} strength={p.strength} form={p.form} category={p.category} rx={p.requiresPrescription} />;
}

function ProductCard({ p, accent, onAdd, onOpen, inCart, canBuy = true }: { p: Product; accent: string; pill?: string; onAdd: () => void; onBuy?: () => void; onOpen: () => void; inCart: number; canBuy?: boolean }) {
  const isFr = useLocale() === "fr";
  const badge = !p.available ? "SOLD OUT" : p.lowStock ? "FEW LEFT" : p.requiresPrescription ? "RX" : null;
  return (
    <div className="group flex flex-col">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-[#f3f3f3]">
        <button type="button" onClick={onOpen} className="block h-full w-full" aria-label={`View ${p.name}`}>
          <div className="h-full w-full transition duration-500 group-hover:scale-[1.04]"><ProductArt p={p} /></div>
        </button>
        {badge && <span className="absolute right-3 top-3 rounded-md bg-neutral-900 px-2.5 py-1 text-[9px] font-semibold tracking-[0.12em] text-white">{badge}</span>}
        {p.available && canBuy && (
          <button
            type="button"
            onClick={onAdd}
            className="absolute inset-x-3 bottom-3 rounded-lg py-2.5 text-xs font-medium text-white opacity-100 transition sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100"
            style={{ background: inCart ? accent : "#111" }}
          >
            {inCart ? (isFr ? `Dans le panier (${inCart}) · ajouter un autre` : `In cart (${inCart}) · add one more`) : "Add to cart"}
          </button>
        )}
      </div>
      <button type="button" onClick={onOpen} className="mt-4 text-left">
        <h3 className="line-clamp-2 text-sm text-neutral-900">{p.name}</h3>
        <p className="mt-1 text-xs text-neutral-400">
          {naira(p.price)}
          {p.form ? <span> · {p.form}</span> : null}
        </p>
      </button>
    </div>
  );
}

/** Drug details: big artwork/photo, description, prescription note, quantity, related items. */
function ProductDetail({ p, base, accent, inCart, onSet, onCheckout, related, onOpen }: { p: Product; base: string; accent: string; inCart: number; onSet: (n: number) => void; onCheckout: () => void; related: Product[]; onOpen: (p: Product) => void }) {
  const isFr = useLocale() === "fr";
  useEffect(() => {
    const prev = document.title;
    document.title = `${p.name} · ${naira(p.price)}`;
    window.scrollTo({ top: 0 });
    return () => {
      document.title = prev;
    };
  }, [p]);
  return (
    <section className="mx-3 space-y-3 sm:mx-0 sm:space-y-4" aria-label={p.name}>
      <nav className="flex items-center gap-2 px-2 text-xs text-neutral-500" aria-label="Breadcrumb">
        <a href={base} className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 font-semibold text-neutral-900 hover:bg-neutral-100"><ChevronLeft size={14} /> Back to shop</a>
        <span className="hidden sm:inline">Shop</span>
        {p.category && <><span className="hidden sm:inline">/</span><span className="hidden sm:inline">{p.category}</span></>}
        <span className="hidden sm:inline">/</span>
        <span className="hidden truncate text-neutral-900 sm:inline">{p.name}</span>
      </nav>
      <div className="grid gap-3 sm:gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="relative aspect-square overflow-hidden rounded-[28px] bg-white md:sticky md:top-4 md:self-start">
          <ProductArt p={p} size={1.9} />
          {p.category && <span className="absolute right-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-medium text-neutral-900">{p.category}</span>}
          {p.requiresPrescription && <span className="absolute left-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-semibold text-red-600">Rx</span>}
        </div>
        <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
          <div className="rounded-[28px] bg-white p-5 sm:p-7">
            <div className="text-xs text-neutral-400">{p.form ?? "Medicine"}{p.strength ? ` · ${p.strength}` : ""}</div>
            <h1 className="mt-1 text-2xl font-semibold leading-tight tracking-tight sm:text-4xl">{p.name}</h1>
            {p.brandName && p.brandName !== p.genericName && <div className="mt-1 text-sm text-neutral-500">{isFr ? "Générique : " : "Generic: "}{p.genericName}</div>}
            <div className="mt-4 text-3xl font-bold sm:text-4xl">{naira(p.price)}</div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${p.available ? "bg-green-50 text-green-700" : "bg-neutral-100 text-neutral-500"}`}>{p.available ? (p.lowStock ? "Few left" : "In stock") : "Out of stock"}</span>
              {p.requiresPrescription && <span className="rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600">Prescription needed</span>}
            </div>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex items-center justify-between gap-1 rounded-full bg-neutral-100 p-1 sm:justify-start">
                <button disabled={!p.available || !inCart} onClick={() => onSet(inCart - 1)} aria-label="Less" className="grid h-10 w-10 place-items-center rounded-full bg-white text-neutral-900 disabled:opacity-40"><Minus size={14} /></button>
                <span className="w-10 text-center text-sm font-semibold">{inCart}</span>
                <button disabled={!p.available} onClick={() => onSet(inCart + 1)} aria-label="More" className="grid h-10 w-10 place-items-center rounded-full bg-white text-neutral-900 disabled:opacity-40"><Plus size={14} /></button>
              </div>
              <button disabled={!p.available} onClick={() => { if (!inCart) onSet(1); onCheckout(); }} className="flex-1 rounded-full py-3.5 text-sm font-semibold text-white disabled:opacity-40" style={{ background: accent }}>
                {inCart ? `${isFr ? "Commander" : "Checkout"} · ${naira(p.price * inCart)}` : "Buy now"}
              </button>
            </div>
            {!inCart && p.available && <button onClick={() => onSet(1)} className="mt-2 w-full rounded-full border border-neutral-200 py-3 text-sm font-semibold hover:bg-neutral-50">Add to cart</button>}
          </div>
          <div className="rounded-[28px] bg-white p-5 text-sm leading-relaxed text-neutral-700 sm:p-7">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">About this medicine</div>
            <p className="whitespace-pre-line">{p.description || "Ask our pharmacist about dosage and whether this is right for you."}</p>
            {p.requiresPrescription && <p className="mt-3 rounded-2xl bg-red-50 p-3 text-xs text-red-700">Bring or send your prescription. The pharmacist checks it before your order is confirmed.</p>}
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            <button onClick={() => window.dispatchEvent(new Event("shop:open-chat"))} className="flex items-center justify-center gap-2 rounded-[22px] bg-white p-4 hover:bg-neutral-50"><MessageCircle size={16} /> Ask a pharmacist</button>
            <a href="#contact" className="flex items-center justify-center gap-2 rounded-[22px] bg-white p-4 hover:bg-neutral-50"><Phone size={16} /> Contact store</a>
            <ShareButton className="col-span-2 sm:col-span-1" url={typeof window !== "undefined" ? window.location.origin + base + "/" + p.id : ""} title={`${p.name} — ${naira(p.price)}`} text={`${p.name} for ${naira(p.price)} — order online:`} accent={accent} label="Share product" />
          </div>
        </div>
      </div>
      {related.length > 0 && (
        <div className="rounded-[28px] bg-white p-4 sm:p-6">
          <div className="mb-3 text-sm font-semibold">{isFr ? `Plus dans ${p.category}` : `More in ${p.category}`}</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {related.map((r) => (
              <a key={r.id} href={`${base}/${r.id}`} onClick={(e) => { e.preventDefault(); onOpen(r); }} className="text-left">
                <div className="aspect-square overflow-hidden rounded-2xl"><ProductArt p={r} size={0.8} /></div>
                <div className="mt-1.5 truncate text-sm font-medium">{r.name}</div>
                <div className="text-xs text-neutral-500">{naira(r.price)}</div>
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/** Chat with the pharmacist. The conversation token stays in this browser only. */
function ShopChat({ slug, storeName, accent }: { slug: string; storeName: string; accent: string }) {
  const key = `shop-chat:${slug}`;
  const [open, setOpen] = useState(false);
  const [sess, setSess] = useState<{ chatId: string; token: string } | null>(null);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [unread, setUnread] = useState(0);
  const [start, setStart] = useState({ name: "", phone: "", message: "" });
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const s = getJsonCookie<{ chatId: string; token: string }>(key);
      if (s?.chatId && s?.token) setSess(s);
    } catch {}
    const h = () => setOpen(true);
    window.addEventListener("shop:open-chat", h);
    return () => window.removeEventListener("shop:open-chat", h);
  }, [key]);

  // check for replies: every 5s while open, every 20s while closed
  useEffect(() => {
    if (!sess) return;
    let stop = false;
    const tick = async () => {
      try {
        const r = await http.post(`/${encodeURIComponent(slug)}/chat/${sess.chatId}/read`, { token: sess.token });
        if (stop) return;
        setMsgs(r.data.messages);
        if (!open) setUnread(r.data.unreadForCustomer || 0);
      } catch (e: any) {
        if (e?.response?.status === 404) {
          removeCookie(key);
          setSess(null);
        }
      }
    };
    void tick();
    const id = setInterval(tick, open ? 5000 : 20000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [sess, open, slug, key]);
  useEffect(() => {
    if (open) setUnread(0);
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [open, msgs.length]);

  async function begin() {
    if (start.name.trim().length < 2) return setErr("Enter your name");
    if (start.phone && !/^\+?[0-9 ]{7,16}$/.test(start.phone.trim())) return setErr("Enter a valid phone number");
    if (!start.message.trim()) return setErr("Type your question");
    setBusy(true);
    setErr(null);
    try {
      const r = await http.post(`/${encodeURIComponent(slug)}/chat`, { name: start.name.trim(), phone: start.phone.trim() || undefined, message: start.message.trim() });
      const s = { chatId: r.data.chatId, token: r.data.token };
      setJsonCookie(key, s, { maxAge: 30 * DAY });
      setSess(s);
      setMsgs(r.data.chat.messages);
    } catch (e) {
      setErr(errText(e, "Could not start the chat"));
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    if (!sess || !draft.trim()) return;
    setBusy(true);
    try {
      const r = await http.post(`/${encodeURIComponent(slug)}/chat/${sess.chatId}/messages`, { token: sess.token, body: draft.trim() });
      setMsgs(r.data.messages);
      setDraft("");
    } catch (e) {
      setErr(errText(e, "Could not send"));
    } finally {
      setBusy(false);
    }
  }

  const field = "w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-neutral-400";
  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} aria-label="Chat with a pharmacist" className="fixed bottom-5 right-5 z-20 flex items-center gap-2 rounded-full py-3 pl-4 pr-5 text-sm font-semibold text-white shadow-xl" style={{ background: accent }}>
          <MessageCircle size={18} /> Ask a pharmacist
          {unread > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[10px]">{unread}</span>}
        </button>
      )}
      {open && (
        <div className="fixed inset-0 z-40 flex flex-col bg-white text-neutral-900 shadow-2xl sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[560px] sm:max-h-[85vh] sm:w-[370px] sm:rounded-2xl sm:border sm:border-neutral-200">
          <div className="flex items-center gap-3 border-b border-neutral-100 px-4 py-3">
            <span className="grid h-9 w-9 place-items-center rounded-full text-white" style={{ background: accent }}><MessageCircle size={16} /></span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{storeName}</div>
              <div className="text-[11px] text-neutral-500">A pharmacist will reply here</div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close chat" className="grid h-8 w-8 place-items-center rounded-full border border-neutral-200"><X size={14} /></button>
          </div>
          {!sess ? (
            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              <p className="pb-1 text-sm text-neutral-600">Ask about a medicine, price or availability. Please don&apos;t share sensitive health details here.</p>
              <input className={field} value={start.name} onChange={(e) => setStart({ ...start, name: e.target.value })} placeholder="Your name, e.g., Ada Okafor" />
              <input className={field} value={start.phone} onChange={(e) => setStart({ ...start, phone: e.target.value })} placeholder="Phone (optional), e.g., +234 803 000 0000" inputMode="tel" />
              <textarea className={field} rows={4} value={start.message} onChange={(e) => setStart({ ...start, message: e.target.value })} placeholder="Your question, e.g., Do you have Coartem in stock?" />
              {err && <p className="text-sm text-red-600">{err}</p>}
              <button onClick={begin} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold text-white disabled:opacity-60" style={{ background: accent }}>
                {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Start chat
              </button>
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-2 overflow-y-auto bg-neutral-50 p-3">
                {msgs.map((m, i) => (
                  <div key={i} className={m.from === "customer" ? "flex justify-end" : "flex"}>
                    <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${m.from === "customer" ? "text-white" : "border border-neutral-200 bg-white"}`} style={m.from === "customer" ? { background: accent } : {}}>
                      {m.from === "store" && <div className="mb-0.5 text-[10px] font-semibold text-neutral-500">{m.authorName ?? "Pharmacist"}</div>}
                      <div className="whitespace-pre-wrap break-words">{m.body}</div>
                      <div className="mt-0.5 text-right text-[10px] opacity-60">{new Date(m.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
                    </div>
                  </div>
                ))}
                {msgs.length > 0 && msgs.every((m) => m.from === "customer") && <p className="pt-2 text-center text-[11px] text-neutral-400">Sent. You can close this — the reply will be waiting here.</p>}
                <div ref={end} />
              </div>
              <div className="flex gap-2 border-t border-neutral-100 p-3">
                <textarea rows={1} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} placeholder="Type a message..." className={`${field} resize-none`} />
                <button onClick={send} disabled={busy || !draft.trim()} aria-label="Send message" className="grid w-10 shrink-0 place-items-center rounded-xl text-white disabled:opacity-50" style={{ background: accent }}><Send size={15} /></button>
              </div>
              {err && <p className="px-3 pb-2 text-sm text-red-600">{err}</p>}
            </>
          )}
        </div>
      )}
    </>
  );
}
