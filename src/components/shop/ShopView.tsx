"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  ChevronLeft,
  ArrowLeft,
  ArrowRight,
  Bike,
  CheckCircle2,
  ChevronDown,
  Clock,
  LayoutGrid,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  Phone,
  Pill,
  Plus,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import { API_CONFIG } from "@/api/config";
import { DrugArt } from "@/components/shop/DrugArt";
import { ShareButton } from "@/components/shop/ShareButton";
import { DAY, getJsonCookie, removeCookie, setJsonCookie } from "@/utils/cookies";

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
.shop-root{overflow-x:hidden}
.shop-root .overflow-x-auto{scrollbar-width:none}.shop-root .overflow-x-auto::-webkit-scrollbar{display:none}
@media (max-width:400px){.shop-root h3{font-size:13px}.shop-root .grid-cols-2>div>.grid-cols-2{grid-template-columns:1fr}}
.shop-dark{background:#0b0b0c!important;color:#f4f4f5!important;color-scheme:dark}
.shop-dark .bg-white,.shop-dark .bg-white\\/95,.shop-dark .bg-white\\/90{background-color:#18181b!important}
.shop-dark .bg-\\[\\#efefef\\],.shop-dark .bg-\\[\\#f4f4f4\\]{background-color:#0b0b0c!important}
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
  const [catsOpen, setCatsOpen] = useState(true);
  const [page, setPage] = useState(1);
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
  const recRef = useRef<HTMLDivElement>(null);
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
  useEffect(() => setPage(1), [q, cat, filter]);
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const pageRows = shown.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const recs = useMemo(() => products.filter((p) => p.available).sort((a, b) => Number(a.requiresPrescription) - Number(b.requiresPrescription)).slice(0, 10), [products]);

  const lines = products.filter((p) => cart[p.id] > 0).map((p) => ({ ...p, qty: cart[p.id] }));
  const count = lines.reduce((t, l) => t + l.qty, 0);
  const subtotal = lines.reduce((t, l) => t + l.qty * l.price, 0);
  const fee = form.fulfilment === "delivery" ? store?.deliveryFee ?? 0 : 0;
  const add = (id: string, d: number) => setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(100, (c[id] ?? 0) + d)) }));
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
    <div className={`shop-root min-h-screen bg-[#efefef] py-0 text-neutral-900 sm:py-6 ${store.themeMode === "dark" ? "shop-dark" : ""}`} style={{ ["--accent" as string]: accent }}>
      <style>{SHOP_THEME_CSS}</style>
      <div className="mx-auto max-w-6xl space-y-3 px-0 sm:space-y-4 sm:px-4">
        {/* ── hero ─────────────────────────────────────────── */}
        <section className={`relative overflow-hidden ${productId ? "h-[68px] sm:h-[64px]" : "h-[340px] bg-white sm:h-[380px] sm:rounded-[32px] lg:h-[420px]"}`}>
          {productId ? null : store.bannerUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={store.bannerUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0 bg-black" />
          )}
          {!productId && <div className="absolute inset-0 bg-gradient-to-b from-black/5 via-transparent to-black/10" />}

          {/* floating nav */}
          <nav className="absolute left-3 right-3 top-3 z-10 flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:left-8 sm:right-8 sm:top-0 sm:rounded-t-none sm:rounded-b-2xl sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white" style={{ background: accent }}><Plus size={18} strokeWidth={3} /></span>
              <a href={base} className="truncate font-semibold">{store.name}</a>
            </div>
            <div className="mx-auto hidden gap-7 text-sm text-neutral-500 md:flex">
              <a href={productId ? base : "#products"} className="font-semibold text-neutral-900">Shop</a>
              <a href="#track" className="hover:text-neutral-900">Track order</a>
              <a href="#contact" className="hover:text-neutral-900">Contact</a>
            </div>
            <div className="ml-auto flex items-center gap-1 md:ml-0">
              <a href={productId ? `${base}#products` : "#products"} aria-label="Search" className="grid h-9 w-9 place-items-center rounded-full border border-neutral-200 hover:bg-neutral-50"><Search size={16} /></a>
              <button onClick={() => setCheckout(true)} aria-label="Open cart" className="relative grid h-9 w-9 place-items-center rounded-full border border-neutral-200 hover:bg-neutral-50">
                <ShoppingBag size={16} />
                {count > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{count}</span>}
              </button>
            </div>
          </nav>

          {!productId && (
            <>
          {/* giant title */}
          <h1 aria-label="Shop" className="pointer-events-none absolute inset-x-0 bottom-[118px] select-none text-center text-[clamp(76px,27vw,210px)] font-black leading-[0.8] tracking-tighter text-white drop-shadow-sm sm:bottom-9">
            Shop
          </h1>

          {/* title bar overlapping the hero */}
          <div className="absolute inset-x-3 bottom-0 z-10 flex flex-col gap-2 rounded-t-2xl bg-white px-4 pb-1 pt-3 sm:inset-x-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pt-4">
            <h2 className="truncate text-lg font-semibold sm:text-xl">{store.tagline || "Everything for your health"}</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setQ(qInput);
                gridRef.current?.scrollIntoView({ behavior: "smooth" });
              }}
              className="flex w-full items-center gap-2 rounded-full border border-neutral-200 py-1 pl-3 pr-1 sm:w-80"
            >
              <Search size={14} className="shrink-0 text-neutral-400" />
              <input value={qInput} onChange={(e) => { setQInput(e.target.value); if (!e.target.value) setQ(""); }} placeholder={`Search ${store.name}...`} className="min-w-0 flex-1 bg-transparent text-xs outline-none" />
              <button className="rounded-full px-4 py-1.5 text-xs font-semibold text-white" style={{ background: accent }}>Search</button>
            </form>
          </div>
            </>
          )}
        </section>

        {payNote && (
          <div className="mx-3 flex flex-wrap items-center gap-3 rounded-[28px] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:mx-0 sm:p-5">
            <span className="min-w-0 flex-1">{payNote}</span>
            {placed && !placed.paid && (
              <button onClick={() => payNow(placed.trackingCode)} className="rounded-full px-4 py-2 text-xs font-semibold text-white" style={{ background: store.accentColor || "#111" }}>Pay {naira(placed.total)} now</button>
            )}
          </div>
        )}
        {placed?.paid && (
          <div className="mx-3 rounded-[28px] border border-green-200 bg-green-50 p-4 sm:mx-0 sm:p-5">
            <div className="flex items-center gap-2 font-semibold text-green-700"><CheckCircle2 size={18} /> Paid — order {placed.orderNumber} placed ({naira(placed.total)})</div>
            <p className="mt-1 text-sm text-green-800">
              Keep your tracking code: <b className="font-mono">{placed.trackingCode}</b>. The pharmacy will confirm and send it out.
              {placed.needsPrescription ? " Some items need a prescription — have it ready." : ""}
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
                p={p}
                base={base}
                accent={accent}
                inCart={cart[p.id] ?? 0}
                onSet={(n) => setCart((c) => ({ ...c, [p.id]: Math.max(0, Math.min(100, n)) }))}
                onCheckout={() => setCheckout(true)}
                related={products.filter((x) => x.id !== p.id && x.category === p.category).slice(0, 4)}
                onOpen={openProduct}
              />
            );
          })()
        ) : (
          /* ── catalogue ── */
          <section id="products" ref={gridRef} className="grid scroll-mt-4 grid-cols-1 gap-3 px-3 sm:gap-4 sm:px-0 md:grid-cols-[230px_minmax(0,1fr)] [&>*]:min-w-0">
            <aside className="h-fit space-y-1 rounded-[28px] bg-white p-5 text-sm md:sticky md:top-4">
              <h3 className="mb-3 text-base font-semibold">Category</h3>
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:hidden">
                {[["", "All"], ...cats.map(([c]) => [c, c])].map(([k, l]) => (
                  <button key={k || "all"} onClick={() => setCat(k)} className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs ${cat === k ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200"}`}>{l}</button>
                ))}
              </div>
              <div className="hidden md:block">
                <button onClick={() => { setCat(""); setCatsOpen((o) => !o); }} className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs ${!cat ? "bg-neutral-100 font-medium" : ""}`}>
                  <LayoutGrid size={14} /> All products
                  <span className="ml-auto rounded-md bg-red-500 px-1.5 text-[10px] font-bold text-white">{products.length}</span>
                  <ChevronDown size={13} className={`transition ${catsOpen ? "" : "-rotate-90"}`} />
                </button>
                {catsOpen && (
                  <ul className="ml-4 border-l border-neutral-200">
                    {cats.map(([c, n]) => (
                      <li key={c}>
                        <button onClick={() => setCat(c)} className={`relative flex w-full items-center gap-2 py-2 pl-4 text-left text-xs before:absolute before:left-0 before:top-1/2 before:h-px before:w-3 before:bg-neutral-200 ${cat === c ? "font-semibold text-neutral-900" : "text-neutral-600 hover:text-neutral-900"}`}>
                          <Pill size={12} /> {c} <span className="ml-auto text-[10px] text-neutral-400">{n}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-2 space-y-0.5">
                  {([["instock", "In stock", Package], ["otc", "No prescription needed", ShieldCheck], ["few", "Few left", Sparkles]] as const).map(([k, l, Icon]) => (
                    <button key={k} onClick={() => setFilter(filter === k ? "" : k)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs ${filter === k ? "bg-neutral-100 font-medium" : "text-neutral-600 hover:text-neutral-900"}`}>
                      <Icon size={14} /> {l}
                      {filter === k && <X size={12} className="ml-auto" />}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2 overflow-x-auto pt-2 md:hidden">
                {([["instock", "In stock"], ["otc", "No prescription"], ["few", "Few left"]] as const).map(([k, l]) => (
                  <button key={k} onClick={() => setFilter(filter === k ? "" : k)} className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs ${filter === k ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200"}`}>{l}</button>
                ))}
              </div>
            </aside>

            <div className="rounded-[28px] bg-white p-4 sm:p-6">
              {q && (
                <div className="mb-4 flex items-center gap-2 text-sm text-neutral-500">
                  Results for “{q}” <button onClick={() => { setQ(""); setQInput(""); }} className="rounded-full bg-neutral-100 p-1" aria-label="Clear search"><X size={12} /></button>
                </div>
              )}
              {pageRows.length === 0 ? (
                <p className="py-20 text-center text-sm text-neutral-500">No products match.</p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
                  {pageRows.map((p) => (
                    <ProductCard key={p.id} p={p} accent={accent} pill={pill} onAdd={() => add(p.id, 1)} onBuy={() => buyNow(p.id)} onOpen={() => openProduct(p)} inCart={cart[p.id] ?? 0} />
                  ))}
                </div>
              )}

              {pages > 1 && (
                <div className="mt-10 flex items-center justify-between border-t border-neutral-100 pt-5 text-xs">
                  <button disabled={page === 1} onClick={() => setPage(page - 1)} className="flex items-center gap-1 font-medium disabled:opacity-30"><ArrowLeft size={14} /> Previous</button>
                  <div className="flex gap-1">
                    {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                      <button key={n} onClick={() => setPage(n)} className={`h-7 w-7 rounded-md ${n === page ? "bg-neutral-100 font-semibold" : "text-neutral-500"}`}>{n}</button>
                    ))}
                  </div>
                  <button disabled={page === pages} onClick={() => setPage(page + 1)} className="flex items-center gap-1 font-medium disabled:opacity-30">Next <ArrowRight size={14} /></button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ── recommendations ─────────────────────────────── */}
        {recs.length > 2 && (
          <section className="mx-3 overflow-hidden rounded-[28px] bg-white px-4 py-6 sm:mx-0 sm:px-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Explore our recommendations</h2>
              <div className="flex gap-3">
                <button aria-label="Scroll left" onClick={() => recRef.current?.scrollBy({ left: -300, behavior: "smooth" })}><ArrowLeft size={20} /></button>
                <button aria-label="Scroll right" onClick={() => recRef.current?.scrollBy({ left: 300, behavior: "smooth" })}><ArrowRight size={20} /></button>
              </div>
            </div>
            <div ref={recRef} className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-6 sm:px-6">
              {recs.map((p) => (
                <div key={p.id} className="w-[220px] shrink-0 snap-start sm:w-[260px]">
                  <ProductCard p={p} accent={accent} pill={pill} onAdd={() => add(p.id, 1)} onBuy={() => buyNow(p.id)} onOpen={() => openProduct(p)} inCart={cart[p.id] ?? 0} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── dark CTA with order tracking ────────────────── */}
        <section id="track" className="mx-3 scroll-mt-4 rounded-[28px] bg-gradient-to-br from-neutral-800 to-neutral-950 p-6 text-white sm:mx-0 sm:p-8">
          <div className="grid gap-6 md:grid-cols-2 md:items-end">
            <div>
              <h2 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Already ordered?<br />Track it here.</h2>
              <form onSubmit={(e) => { e.preventDefault(); void track(); }} className="mt-5 flex max-w-sm items-center gap-2 rounded-full border-2 border-white/80 bg-white py-1 pl-4 pr-1">
                <input value={trackCode} onChange={(e) => setTrackCode(e.target.value.toUpperCase())} placeholder="Tracking code, e.g., 3F9A1C2B7D" className="min-w-0 flex-1 bg-transparent text-xs text-neutral-900 outline-none" />
                <button className="rounded-full bg-neutral-900 px-4 py-1.5 text-xs font-semibold">Track</button>
              </form>
              {tracked && (
                <div className="mt-3 max-w-sm rounded-xl bg-white/10 p-3 text-sm">
                  <div className="font-semibold">{tracked.orderNumber} · {naira(tracked.total)}</div>
                  <div className={tracked.status === "cancelled" ? "text-red-300" : tracked.status === "pending_payment" ? "text-amber-300" : "text-green-300"}>{STATUS_TEXT[tracked.status] ?? tracked.status}</div>
                  {tracked.status === "out_for_delivery" && tracked.dispatch?.riderName && (
                    <div className="mt-2 rounded-lg bg-white/10 p-2 text-xs">
                      Rider: <b>{tracked.dispatch.riderName}</b>{tracked.dispatch.vehicle ? ` · ${tracked.dispatch.vehicle}` : ""}{tracked.dispatch.plateNumber ? ` (${tracked.dispatch.plateNumber})` : ""}
                      {tracked.dispatch.riderPhone && <a href={`tel:${tracked.dispatch.riderPhone}`} className="ml-1 font-semibold underline">Call {tracked.dispatch.riderPhone}</a>}
                    </div>
                  )}
                  {tracked.status === "pending_payment" && (
                    <button onClick={() => payNow(trackCode.trim())} className="mt-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-neutral-900">Pay now</button>
                  )}
                </div>
              )}
              {error && !checkout && <p className="mt-2 text-sm text-red-300">{error}</p>}
            </div>
            <div className="text-xs leading-relaxed text-white/70 md:justify-self-end md:text-right">
              <div className="mb-2 text-sm font-semibold text-white">{store.name}</div>
              Genuine medicines from a licensed pharmacy.{store.delivery ? ` Delivery ${naira(store.deliveryFee)}${store.deliveryAreas ? ` to ${store.deliveryAreas}` : ""}.` : ""}
              {store.pickup ? " Or pick up in store." : ""} Pay securely online with card, transfer or USSD.
            </div>
          </div>
        </section>

        {/* ── contact us ─────────────────────────────────── */}
        <section id="contact" className="mx-3 scroll-mt-4 grid gap-3 sm:mx-0 sm:gap-4 md:grid-cols-3">
          <div className="rounded-[28px] bg-white p-6 md:col-span-1">
            <div className="text-xs text-neutral-400">Contact us</div>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">{store.name}</h2>
            {store.about && <p className="mt-2 text-sm leading-relaxed text-neutral-600">{store.about}</p>}
            {store.openingHours && <div className="mt-4 flex items-center gap-2 rounded-2xl bg-neutral-100 px-3 py-2.5 text-sm"><Clock size={15} className="text-neutral-500" /> {store.openingHours}</div>}
            <div className="mt-4 flex gap-2">
              {(contactPhones[0]) && <a href={`tel:${contactPhones[0].replace(/\s/g, "")}`} aria-label="Call" className="grid h-10 w-10 place-items-center rounded-full bg-neutral-900 text-white"><Phone size={16} /></a>}
              {store.whatsapp && <a href={`https://wa.me/${store.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="grid h-10 w-10 place-items-center rounded-full bg-neutral-900 text-white"><MessageCircle size={16} /></a>}
              {(store.contacts?.emails?.[0]) && <a href={`mailto:${store.contacts.emails[0]}`} aria-label="Email" className="grid h-10 w-10 place-items-center rounded-full bg-neutral-900 text-white"><Mail size={16} /></a>}
              <button onClick={() => window.dispatchEvent(new Event("shop:open-chat"))} aria-label="Chat" className="grid h-10 w-10 place-items-center rounded-full bg-neutral-900 text-white"><Send size={15} /></button>
            </div>
            <ShareButton className="mt-4 [&>button]:bg-neutral-100" url={typeof window !== "undefined" ? window.location.origin + base : ""} title={store.name} text={`${store.name} — order medicines online:`} accent={accent} label="Share this store" />
          </div>
          <div className="grid gap-3 sm:gap-4 md:col-span-2 md:grid-cols-2">
            {contactAddresses.length > 0 && (
              <div className="rounded-[28px] bg-white p-5 md:col-span-2">
                <div className="mb-2 text-sm font-semibold">Visit us</div>
                <ul className="space-y-2">
                  {contactAddresses.map((a) => (
                    <li key={a}>
                      <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl bg-neutral-100 px-3 py-3 text-sm hover:bg-neutral-200">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white"><MapPin size={15} /></span>
                        <span className="min-w-0 flex-1">{a}</span>
                        <ArrowRight size={14} className="text-neutral-400" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="rounded-[28px] bg-white p-5">
              <div className="mb-2 text-sm font-semibold">Call us</div>
              {contactPhones.length ? (
                <ul className="space-y-1">
                  {contactPhones.map((ph) => (
                    <li key={ph}><a href={`tel:${ph.replace(/\s/g, "")}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 text-sm hover:bg-neutral-100"><span className="grid h-9 w-9 place-items-center rounded-full bg-neutral-100"><Phone size={14} /></span>{ph}</a></li>
                  ))}
                </ul>
              ) : <p className="text-sm text-neutral-400">Chat with us instead.</p>}
            </div>
            <div className="rounded-[28px] bg-white p-5">
              <div className="mb-2 text-sm font-semibold">Email us</div>
              {store.contacts?.emails?.length ? (
                <ul className="space-y-1">
                  {store.contacts.emails.map((em) => (
                    <li key={em}><a href={`mailto:${em}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 text-sm hover:bg-neutral-100"><span className="grid h-9 w-9 place-items-center rounded-full bg-neutral-100"><Mail size={14} /></span><span className="truncate">{em}</span></a></li>
                  ))}
                </ul>
              ) : <p className="text-sm text-neutral-400">Chat with us instead.</p>}
            </div>
          </div>
        </section>

        <footer className="flex flex-wrap justify-between gap-2 px-5 pb-6 pt-2 text-[11px] text-neutral-500 sm:px-2">
          <span>© {new Date().getFullYear()} {store.name}. All rights reserved.</span>
          <span className="flex gap-4">
            <a href="#track" className="hover:text-neutral-900">Track order</a>
            <button onClick={() => window.dispatchEvent(new Event("shop:open-chat"))} className="hover:text-neutral-900">Ask a pharmacist</button>
            <span>Powered by Medicules</span>
          </span>
        </footer>
      </div>

      {/* ── cart drawer ───────────────────────────────────── */}
      {checkout && (
        <div className="fixed inset-0 z-30 flex justify-end bg-black/40" onClick={() => setCheckout(false)}>
          <aside className="flex h-full w-full max-w-md flex-col bg-white" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
              <h2 className="text-lg font-semibold">Your cart</h2>
              <button onClick={() => setCheckout(false)} aria-label="Close cart" className="grid h-8 w-8 place-items-center rounded-full border border-neutral-200"><X size={15} /></button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {lines.length === 0 ? (
                <p className="py-10 text-center text-sm text-neutral-500">Your cart is empty.</p>
              ) : (
                <>
                  <ul className="space-y-3">
                    {lines.map((l) => (
                      <li key={l.id} className="flex items-center gap-3 text-sm">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl">{l.image ? <img src={l.image} alt="" className="h-full w-full object-cover" /> : <DrugArt name={l.genericName} form={l.form} size={0.4} />}</div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{l.name}</div>
                          <div className="text-xs text-neutral-500">{naira(l.price)}</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => add(l.id, -1)} className="grid h-7 w-7 place-items-center rounded-full border border-neutral-200" aria-label="Less"><Minus size={12} /></button>
                          <span className="w-5 text-center">{l.qty}</span>
                          <button onClick={() => add(l.id, 1)} className="grid h-7 w-7 place-items-center rounded-full border border-neutral-200" aria-label="More"><Plus size={12} /></button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {store.pickup && store.delivery && (
                    <div className="grid grid-cols-2 gap-2 rounded-full bg-neutral-100 p-1">
                      {(["pickup", "delivery"] as const).map((f) => (
                        <button key={f} onClick={() => setForm({ ...form, fulfilment: f })} className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-sm font-medium ${form.fulfilment === f ? "bg-white shadow-sm" : "text-neutral-500"}`}>
                          {f === "pickup" ? <Package size={14} /> : <Bike size={14} />} {f === "pickup" ? "Pickup" : "Delivery"}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="rounded-2xl border border-neutral-200 p-3">
                    <label className="flex cursor-pointer items-center justify-between gap-3">
                      <span>
                        <span className="block text-sm font-semibold">I&apos;m a patient here</span>
                        <span className="block text-xs text-neutral-500">Use your patient ID to fill in your details and keep this order on your record.</span>
                      </span>
                      <input type="checkbox" className="h-5 w-5 shrink-0" style={{ accentColor: accent }} checked={asPatient} onChange={(e) => { setAsPatient(e.target.checked); setVerified(null); setPidError(null); }} />
                    </label>
                    {asPatient && (
                      verified ? (
                        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-green-50 px-3 py-2.5 text-sm text-green-800">
                          <span className="min-w-0 truncate">✓ {verified.name} · {verified.patientId}</span>
                          <button className="shrink-0 text-xs font-semibold underline" onClick={() => { setVerified(null); setPid(""); }}>Change</button>
                        </div>
                      ) : (
                        <div className="mt-3 space-y-2">
                          <div className="grid gap-2 sm:grid-cols-2">
                            <input value={pid} onChange={(e) => setPid(e.target.value.toUpperCase())} placeholder="Patient ID, e.g., MRN-0002" className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-neutral-400" />
                            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone on your file, e.g., 0803..." inputMode="tel" className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-neutral-400" />
                          </div>
                          {pidError && <p className="text-xs text-red-600">{pidError}</p>}
                          <button onClick={findPatient} disabled={checking} className="w-full rounded-full py-2.5 text-sm font-semibold text-white disabled:opacity-50" style={{ background: accent }}>{checking ? "Checking..." : "Find my details"}</button>
                          <p className="text-[11px] text-neutral-500">Your patient ID is on your clinic card or receipt. We only show your details when the phone number matches our records.</p>
                        </div>
                      )
                    )}
                  </div>
                  <div className="space-y-2">
                    <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name, e.g., Ada Okafor" className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-neutral-400" />
                    <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone, e.g., +234 803 000 0000" inputMode="tel" className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-neutral-400" />
                    <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email for your receipt (optional)" type="email" inputMode="email" className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-neutral-400" />
                    {form.fulfilment === "delivery" && (
                      <textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Delivery address, e.g., 5 Allen Avenue, Ikeja" rows={2} className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-neutral-400" />
                    )}
                    <textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Note for the pharmacist (optional), e.g., I have a prescription" rows={2} className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-neutral-400" />
                  </div>
                </>
              )}
            </div>
            {lines.length > 0 && (
              <div className="border-t border-neutral-100 p-5">
                <div className="flex justify-between text-sm text-neutral-500"><span>Subtotal</span><span>{naira(subtotal)}</span></div>
                {fee > 0 && <div className="flex justify-between text-sm text-neutral-500"><span>Delivery</span><span>{naira(fee)}</span></div>}
                <div className="mt-1 flex justify-between text-lg font-bold"><span>Total</span><span>{naira(subtotal + fee)}</span></div>
                <p className="mt-1 text-xs text-neutral-500">You pay now with card, bank transfer or USSD (Paystack). Your order goes to the pharmacy once paid.</p>
                {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
                <button onClick={place} disabled={placing} className="mt-3 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white disabled:opacity-60" style={{ background: accent }}>
                  {placing && <Loader2 size={15} className="animate-spin" />} Pay {naira(subtotal + fee)} &amp; place order
                </button>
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
  return p.image ? <img src={p.image} alt={p.name} className="h-full w-full object-cover" loading="lazy" /> : <DrugArt name={p.genericName} form={p.form} size={size} />;
}

function ProductCard({ p, accent, pill, onAdd, onBuy, onOpen, inCart }: { p: Product; accent: string; pill: string; onAdd: () => void; onBuy: () => void; onOpen: () => void; inCart: number }) {
  return (
    <div className="flex flex-col rounded-[24px] border border-neutral-100 bg-white p-2.5 transition hover:shadow-[0_8px_30px_rgba(0,0,0,.06)]">
      <button type="button" onClick={onOpen} className="relative block aspect-[4/3] overflow-hidden rounded-[18px] text-left" aria-label={`View ${p.name}`}>
        <ProductArt p={p} />
        {p.category && <span className={`absolute right-2 top-2 hidden sm:inline-flex ${pill}`}>{p.category}</span>}
        {p.requiresPrescription && <span className="absolute left-2 top-2 rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-red-600">Rx</span>}
        {!p.available && <span className="absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-neutral-500">Out of stock</span>}
      </button>
      <button type="button" onClick={onOpen} className="mt-3 flex items-start justify-between gap-2 px-1 text-left">
        <h3 className="line-clamp-2 text-sm font-medium sm:text-base">{p.name}</h3>
        <span className="shrink-0 text-sm font-semibold sm:text-base">{naira(p.price)}</span>
      </button>
      <div className="mt-0.5 flex items-center gap-1 px-1 text-[11px] text-neutral-500">
        <Tag size={11} /> {p.form ?? "Medicine"}{p.lowStock ? <span className="ml-1 text-amber-600">· few left</span> : null}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button disabled={!p.available} onClick={onAdd} className="rounded-full border border-neutral-200 py-2 text-[11px] font-semibold hover:bg-neutral-50 disabled:opacity-40 sm:text-xs">
          {inCart ? `In cart (${inCart})` : "Add to cart"}
        </button>
        <button disabled={!p.available} onClick={onBuy} className="rounded-full py-2 text-[11px] font-semibold text-white disabled:opacity-40 sm:text-xs" style={{ background: accent }}>Buy now</button>
      </div>
    </div>
  );
}

/** Drug details: big artwork/photo, description, prescription note, quantity, related items. */
function ProductDetail({ p, base, accent, inCart, onSet, onCheckout, related, onOpen }: { p: Product; base: string; accent: string; inCart: number; onSet: (n: number) => void; onCheckout: () => void; related: Product[]; onOpen: (p: Product) => void }) {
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
            {p.brandName && p.brandName !== p.genericName && <div className="mt-1 text-sm text-neutral-500">Generic: {p.genericName}</div>}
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
                {inCart ? `Checkout · ${naira(p.price * inCart)}` : "Buy now"}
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
          <div className="mb-3 text-sm font-semibold">More in {p.category}</div>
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
