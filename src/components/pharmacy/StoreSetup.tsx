"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bike, Camera, ChevronDown, Copy, ExternalLink, ImagePlus, Loader2, Mail, MapPin, Package, Phone, Plus, Save, Search, Store, Trash2, X, CreditCard } from "lucide-react";
import api, { getErrorMessage } from "@/api/services";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useToast } from "@/contexts/toast-context";
import { ToggleSwitch } from "@/components/ui/items";
import { DrugArt } from "@/components/shop/DrugArt";

/* Pharmacy Setup → Online Store. Soft white cards on a light canvas.
   The pharmacy's admin opens the store, uploads a cover, sets contacts, delivery fee, and picks products. */

type CatalogDrug = {
  _id: string;
  code: string;
  genericName: string;
  brandName?: string;
  strength?: string;
  form?: string;
  category?: string;
  price: number;
  requiresPrescription: boolean;
  isControlled: boolean;
  inStock: number;
};
type Product = { drug: string; price: number; visible: boolean; requiresPrescription?: boolean; image?: string; description?: string };
type Contacts = { emails: string[]; phones: string[]; addresses: string[] };
type Settings = {
  enabled: boolean;
  slug: string;
  name: string;
  tagline?: string;
  about?: string;
  whatsapp?: string;
  openingHours?: string;
  pickup: boolean;
  delivery: boolean;
  deliveryFee: number;
  deliveryAreas?: string;
  bannerUrl?: string;
  accentColor?: string;
  themeMode?: "light" | "dark";
  contacts?: Contacts;
  products: Product[];
};

const naira = (n: number) => `₦${Math.round(n).toLocaleString()}`;
/** Public shop address: shop.medicules.com/<link> when NEXT_PUBLIC_SHOP_URL is set, else this site's /shop/<link>. */
export function shopUrl(slug: string) {
  const base = process.env.NEXT_PUBLIC_SHOP_URL?.replace(/\/$/, "");
  if (base) return `${base}/${slug}`;
  return typeof window !== "undefined" ? `${window.location.origin}/shop/${slug}` : `/shop/${slug}`;
}

const card = "rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,.04)] dark:bg-neutral-900 sm:p-6";
const input = "w-full rounded-2xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-neutral-400 dark:border-white/10 dark:bg-neutral-900 dark:text-white";
const label = "mb-1 block text-xs font-medium text-neutral-500";
const pillBtn = "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition disabled:opacity-50";

async function uploadImage(facilityId: string, file: File) {
  if (file.size > 3 * 1024 * 1024) throw new Error("Images must be under 3 MB");
  const fd = new FormData();
  fd.append("file", file);
  const r = await api.post(`/companies/${facilityId}/pharmacy-store/upload`, fd, { headers: { "Content-Type": "multipart/form-data" } });
  return r.data.url as string;
}

function ListEditor({ icon, items, onChange, placeholder, add }: { icon: React.ReactNode; items: string[]; onChange: (v: string[]) => void; placeholder: string; add: string }) {
  return (
    <div className="space-y-2">
      {items.map((v, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-neutral-100 text-neutral-500 dark:bg-white/5">{icon}</span>
          <input className={input} value={v} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} placeholder={placeholder} />
          <button type="button" aria-label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-red-500"><Trash2 size={15} /></button>
        </div>
      ))}
      {items.length < 5 && (
        <button type="button" onClick={() => onChange([...items, ""])} className="flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-200 dark:bg-white/5 dark:text-white">
          <Plus size={13} /> {add}
        </button>
      )}
    </div>
  );
}

/** A plain, safe first draft from the catalogue details. The pharmacist edits it before saving. */
function draftDescription(d: CatalogDrug, rx: boolean) {
  const name = [d.brandName || d.genericName, d.strength].filter(Boolean).join(" ");
  const what = d.brandName && d.brandName !== d.genericName ? ` (${d.genericName})` : "";
  const form = d.form ? ` ${d.form.toLowerCase()}` : "";
  const use = d.category ? ` It is used as ${/^[aeiou]/i.test(d.category) ? "an" : "a"} ${d.category.toLowerCase()}.` : "";
  return `${name}${what}${form}.${use} Take it exactly as your doctor or pharmacist tells you, and read the leaflet in the pack. ${rx ? "A valid prescription is needed for this medicine." : "Ask our pharmacist if you are unsure it is right for you."}`.replace(/\s+/g, " ").trim();
}

export function StoreSetup() {
  const { facilityId } = useFacilityId();
  const { showToast } = useToast();
  const [s, setS] = useState<Settings | null>(null);
  const [catalog, setCatalog] = useState<CatalogDrug[]>([]);
  const [q, setQ] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  // the store can only open once the hospital's own Paystack keys are saved (money goes to their account)
  const [payments, setPayments] = useState<{ ready: boolean; mode: "test" | "live" | null } | null>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!facilityId) return;
    api
      .get(`/companies/${facilityId}/pharmacy-store/settings`)
      .then((r) => {
        const st = r.data.settings;
        // older stores kept a single phone/address — fold them into the contact lists once
        const c: Contacts = st.contacts ?? { emails: [], phones: [], addresses: [] };
        if (!c.phones?.length && st.phone) c.phones = [st.phone];
        if (!c.addresses?.length && st.address) c.addresses = [st.address];
        setS({ ...st, contacts: { emails: c.emails ?? [], phones: c.phones ?? [], addresses: c.addresses ?? [] } });
        setCatalog(r.data.catalog);
        setPayments(r.data.payments ?? { ready: false, mode: null });
      })
      .catch((e) => showToast(getErrorMessage(e, "Could not load the store"), "error"));
  }, [facilityId, showToast]);

  const selected = useMemo(() => new Map((s?.products ?? []).map((p) => [p.drug, p])), [s]);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return catalog.filter((d) => !t || [d.genericName, d.brandName, d.code, d.category].some((x) => x?.toLowerCase().includes(t)));
  }, [catalog, q]);
  const link = s ? shopUrl(s.slug) : "";
  const missingDesc = (s?.products ?? []).filter((p) => p.visible && !p.description?.trim()).length;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((x) => (x ? { ...x, [k]: v } : x));
  const setContacts = (k: keyof Contacts, v: string[]) => setS((x) => (x ? { ...x, contacts: { ...(x.contacts as Contacts), [k]: v } } : x));
  const patchProduct = (id: string, p: Partial<Product>) => setS((x) => (x ? { ...x, products: x.products.map((pp) => (pp.drug === id ? { ...pp, ...p } : pp)) } : x));

  function toggle(d: CatalogDrug) {
    if (!s) return;
    set("products", selected.has(d._id) ? s.products.filter((p) => p.drug !== d._id) : [...s.products, { drug: d._id, price: d.price, visible: true }]);
  }
  function addAllInStock() {
    if (!s) return;
    const add = catalog.filter((d) => d.inStock > 0 && !d.isControlled && !selected.has(d._id)).map((d) => ({ drug: d._id, price: d.price, visible: true }));
    set("products", [...s.products, ...add]);
    showToast(`${add.length} in-stock products added — remember to save`, "success");
  }

  async function onUpload(file: File | undefined, target: "cover" | string) {
    if (!file || !facilityId) return;
    setUploading(target);
    try {
      const url = await uploadImage(facilityId, file);
      if (target === "cover") set("bannerUrl", url);
      else patchProduct(target, { image: url });
      showToast("Photo uploaded — remember to save", "success");
    } catch (e: any) {
      showToast(e?.message && !e.response ? e.message : getErrorMessage(e, "Upload failed"), "error");
    } finally {
      setUploading(null);
    }
  }

  async function save() {
    if (!s || !facilityId) return;
    if (s.enabled && payments && !payments.ready) return showToast("Set up Paystack first, so store payments go to your own account", "error");
    const bare = s.products.filter((p) => p.visible && !p.description?.trim());
    if (bare.length) {
      setExpanded(bare[0].drug);
      return showToast(`Add a description to ${bare.length} product${bare.length === 1 ? "" : "s"} before saving (or hide ${bare.length === 1 ? "it" : "them"}).`, "error");
    }
    if (s.enabled && s.products.length === 0) return showToast("Pick at least one product before opening the store", "error");
    if (s.enabled && !s.pickup && !s.delivery) return showToast("Turn on pickup, delivery or both", "error");
    const c = s.contacts as Contacts;
    const contacts = { emails: c.emails.map((x) => x.trim()).filter(Boolean), phones: c.phones.map((x) => x.trim()).filter(Boolean), addresses: c.addresses.map((x) => x.trim()).filter(Boolean) };
    setSaving(true);
    try {
      const r = await api.put(`/companies/${facilityId}/pharmacy-store/settings`, {
        enabled: s.enabled,
        slug: s.slug,
        name: s.name,
        tagline: s.tagline ?? "",
        about: s.about ?? "",
        whatsapp: s.whatsapp ?? "",
        openingHours: s.openingHours ?? "",
        pickup: s.pickup,
        delivery: s.delivery,
        deliveryFee: Number(s.deliveryFee) || 0,
        deliveryAreas: s.deliveryAreas ?? "",
        bannerUrl: s.bannerUrl ?? "",
        accentColor: /^#[0-9a-f]{6}$/i.test(s.accentColor ?? "") ? s.accentColor : "#111111",
        themeMode: s.themeMode ?? "light",
        // keep the legacy single fields in step for older screens
        phone: contacts.phones[0] ?? "",
        address: contacts.addresses[0] ?? "",
        contacts,
        products: s.products.map((p) => ({ drug: p.drug, price: Number(p.price) || 0, visible: p.visible, ...(p.requiresPrescription !== undefined ? { requiresPrescription: p.requiresPrescription } : {}), image: p.image ?? "", description: p.description ?? "" })),
      });
      setS((x) => (x ? { ...x, ...r.data.settings, contacts } : x));
      showToast(s.enabled ? "Saved — your store is open" : "Saved — store is closed to the public", "success");
    } catch (e) {
      showToast(getErrorMessage(e, "Could not save"), "error");
    } finally {
      setSaving(false);
    }
  }

  if (!s)
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="animate-spin opacity-50" />
      </div>
    );
  const accent = s.accentColor || "#111111";

  return (
    <div className="mx-auto max-w-6xl px-3 pb-10 sm:px-4 md:px-6">
      <div className="rounded-[34px] bg-neutral-100 p-3 text-neutral-900 dark:bg-black dark:text-white sm:p-5">
        {/* header */}
        <div className="mb-4 flex flex-col gap-3 px-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight"><Store size={20} /> Online Store</h1>
            <p className="text-sm text-neutral-500">Your public shop: cover, contacts, delivery and the products you sell.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/care/pharmacy/orders" className={`${pillBtn} bg-white text-neutral-900 shadow-sm dark:bg-neutral-900 dark:text-white`}><Package size={15} /> Orders &amp; messages</Link>
            <button onClick={save} disabled={saving} className={`${pillBtn} bg-neutral-900 text-white dark:bg-white dark:text-neutral-900`}>
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          {/* ── left column ── */}
          <div className="space-y-3 sm:space-y-4">
            {/* status + link */}
            {payments && !payments.ready && (
              <section className="rounded-[28px] border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200 sm:p-5">
                <p className="flex items-center gap-2 text-sm font-semibold"><CreditCard size={16} /> Set up Paystack to open your store</p>
                <p className="mt-1 text-xs leading-relaxed opacity-90">
                  Customers pay online when they order, and the money goes straight to your own Paystack account. Add your Paystack keys first; until then the store stays closed.
                </p>
                <Link href="/dashboard/billing/gateway" className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-900 px-4 py-2 text-xs font-semibold text-white dark:bg-amber-200 dark:text-amber-950">
                  Set up Paystack <ExternalLink size={12} />
                </Link>
              </section>
            )}
            {payments?.ready && payments.mode === "test" && (
              <p className="rounded-2xl bg-sky-50 px-4 py-2.5 text-xs text-sky-900 dark:bg-sky-500/10 dark:text-sky-200">
                Paystack is in <b>test mode</b>: orders work, but no real money is taken. Switch to live keys in <Link href="/dashboard/billing/gateway" className="underline">Payment gateway</Link> before you share your link.
              </p>
            )}
            <section className={card}>
              <ToggleSwitch checked={s.enabled} onChange={(v) => { if (v && payments && !payments.ready) return showToast("Set up Paystack first, so store payments go to your own account", "error"); set("enabled", v); }} label={s.enabled ? "Store is open" : "Store is closed"} description="When open, anyone with your link can browse and order. Stock is only taken when you confirm an order." />
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-neutral-100 px-3 py-2.5 dark:bg-white/5">
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{link}</span>
                <button className="flex items-center gap-1 text-xs font-semibold" onClick={() => navigator.clipboard.writeText(link).then(() => showToast("Link copied", "success"))}><Copy size={13} /> Copy</button>
                {s.enabled && <a href={link} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs font-semibold"><ExternalLink size={13} /> Open</a>}
              </div>
            </section>

            {/* cover photo */}
            <section className={card}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold">Cover photo</h2>
                {s.bannerUrl && <button onClick={() => set("bannerUrl", "")} className="text-xs font-semibold text-neutral-500 hover:text-red-500">Remove</button>}
              </div>
              <button type="button" onClick={() => coverInput.current?.click()} className="group relative block aspect-[16/7] w-full overflow-hidden rounded-3xl bg-neutral-100 dark:bg-white/5">
                {s.bannerUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.bannerUrl} alt="Store cover" className="h-full w-full object-cover" />
                ) : (
                  <div className="absolute inset-0"><DrugArt name={s.name} form="tablet" size={0.9} /></div>
                )}
                <span className="absolute inset-0 grid place-items-center bg-black/0 transition group-hover:bg-black/30">
                  <span className="flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-2 text-xs font-semibold text-neutral-900 shadow">
                    {uploading === "cover" ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />} {s.bannerUrl ? "Change cover" : "Upload cover"}
                  </span>
                </span>
              </button>
              <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { void onUpload(e.target.files?.[0], "cover"); e.target.value = ""; }} />
              <p className="mt-2 text-[11px] text-neutral-400">JPG, PNG or WebP, up to 3 MB. Wide photos (16:7) look best.</p>
              <div className="mt-5">
                <span className={label}>Shop theme</span>
                <div className="grid grid-cols-2 gap-2">
                  {(["light", "dark"] as const).map((m) => {
                    const on = (s.themeMode ?? "light") === m;
                    return (
                      <button key={m} type="button" onClick={() => set("themeMode", m)} aria-pressed={on} className={`rounded-3xl border-2 p-2 text-left transition ${on ? "border-neutral-900 dark:border-white" : "border-transparent"}`}>
                        <div className={`rounded-2xl p-2 ${m === "dark" ? "bg-[#0b0b0c]" : "bg-[#efefef]"}`}>
                          <div className={`mb-1.5 h-3 rounded-full ${m === "dark" ? "bg-[#1c1c1f]" : "bg-white"}`} />
                          <div className="grid grid-cols-3 gap-1">
                            {[0, 1, 2].map((i) => (
                              <div key={i} className={`rounded-lg p-1 ${m === "dark" ? "bg-[#1c1c1f]" : "bg-white"}`}>
                                <div className="mb-1 h-5 rounded-md" style={{ background: `${accent}33` }} />
                                <div className="h-1.5 rounded-full" style={{ background: accent }} />
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="mt-1.5 px-1 text-sm font-medium">{m === "dark" ? "Dark mode" : "Light mode"}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="mt-4">
                <span className={label}>Main colour (buttons, highlights)</span>
                <div className="flex flex-wrap items-center gap-2">
                  {["#111111", "#0f766e", "#1d4ed8", "#16a34a", "#b91c1c", "#7c3aed", "#db2777", "#ea580c", "#0891b2", "#ca8a04"].map((c) => (
                    <button key={c} type="button" aria-label={`Use colour ${c}`} onClick={() => set("accentColor", c)} className={`h-8 w-8 rounded-full ring-offset-2 ${accent.toLowerCase() === c ? "ring-2 ring-neutral-900 dark:ring-white" : ""}`} style={{ background: c }} />
                  ))}
                  <label className="relative flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 pl-1 pr-3 text-xs font-semibold dark:border-white/10" title="Pick any colour">
                    <span className="h-6 w-6 rounded-full bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]" />
                    Custom
                    <input type="color" value={accent} onChange={(e) => set("accentColor", e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Pick any colour" />
                  </label>
                  <input value={accent} onChange={(e) => /^#[0-9a-fA-F]{0,6}$/.test(e.target.value) && set("accentColor", e.target.value)} placeholder="#111111" aria-label="Colour code" className="w-24 rounded-full border border-neutral-200 bg-transparent px-3 py-1.5 font-mono text-xs outline-none dark:border-white/10" />
                </div>
              </div>
            </section>

            {/* details */}
            <section className={`${card} space-y-3`}>
              <h2 className="font-semibold">Store details</h2>
              <label className="block"><span className={label}>Store name</span><input className={input} value={s.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g., Demo Clinic Pharmacy" /></label>
              <label className="block">
                <span className={label}>Store link</span>
                <div className="flex items-center rounded-2xl border border-neutral-200 bg-white pl-3.5 text-sm dark:border-white/10 dark:bg-neutral-900">
                  <span className="shrink-0 text-neutral-400">{(process.env.NEXT_PUBLIC_SHOP_URL?.replace(/^https?:\/\//, "") ?? "…/shop") + "/"}</span>
                  <input className="min-w-0 flex-1 bg-transparent py-2.5 pr-3 outline-none" value={s.slug} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="e.g., demo-clinic" />
                </div>
              </label>
              <label className="block"><span className={label}>Tagline</span><input className={input} value={s.tagline ?? ""} onChange={(e) => set("tagline", e.target.value)} placeholder="e.g., Genuine medicines, delivered fast in Ikeja" /></label>
              <label className="block"><span className={label}>About the pharmacy</span><textarea className={input} rows={3} value={s.about ?? ""} onChange={(e) => set("about", e.target.value)} placeholder="e.g., Licensed by PCN since 2012. Pharmacist on duty every day." /></label>
              <label className="block"><span className={label}>Opening hours</span><input className={input} value={s.openingHours ?? ""} onChange={(e) => set("openingHours", e.target.value)} placeholder="e.g., Mon–Sat 8am–9pm, Sun 12–6pm" /></label>
            </section>

            {/* contacts */}
            <section className={`${card} space-y-4`}>
              <div>
                <h2 className="font-semibold">Contact details</h2>
                <p className="text-xs text-neutral-500">Shown on your shop&apos;s Contact us section. Up to 5 of each.</p>
              </div>
              <div><span className={label}>Phone numbers</span><ListEditor icon={<Phone size={15} />} items={s.contacts!.phones} onChange={(v) => setContacts("phones", v)} placeholder="e.g., +234 803 000 0000" add="Add phone" /></div>
              <div><span className={label}>Email addresses</span><ListEditor icon={<Mail size={15} />} items={s.contacts!.emails} onChange={(v) => setContacts("emails", v)} placeholder="e.g., pharmacy@democlinic.ng" add="Add email" /></div>
              <div><span className={label}>Addresses</span><ListEditor icon={<MapPin size={15} />} items={s.contacts!.addresses} onChange={(v) => setContacts("addresses", v)} placeholder="e.g., 12 Allen Avenue, Ikeja, Lagos" add="Add address" /></div>
              <label className="block"><span className={label}>WhatsApp</span><input className={input} value={s.whatsapp ?? ""} onChange={(e) => set("whatsapp", e.target.value)} placeholder="e.g., +234 803 000 0000" /></label>
            </section>

            {/* fulfilment */}
            <section className={`${card} space-y-3`}>
              <h2 className="font-semibold">Pickup &amp; delivery</h2>
              <ToggleSwitch checked={s.pickup} onChange={(v) => set("pickup", v)} label="In-store pickup" />
              <ToggleSwitch checked={s.delivery} onChange={(v) => set("delivery", v)} label="Home delivery" />
              {s.delivery && (
                <div className="grid gap-3 rounded-3xl bg-neutral-100 p-3 dark:bg-white/5 sm:grid-cols-2">
                  <label className="block">
                    <span className={label}>Delivery fee (₦) — you set this</span>
                    <div className="flex items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3.5 dark:border-white/10 dark:bg-neutral-900">
                      <Bike size={15} className="text-neutral-400" />
                      <input inputMode="numeric" className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none" value={String(s.deliveryFee ?? 0)} onChange={(e) => set("deliveryFee", Number(e.target.value.replace(/\D/g, "")) || 0)} placeholder="e.g., 1500" />
                    </div>
                  </label>
                  <label className="block"><span className={label}>Delivery areas</span><input className={input} value={s.deliveryAreas ?? ""} onChange={(e) => set("deliveryAreas", e.target.value)} placeholder="e.g., Ikeja, Maryland, Ojota" /></label>
                </div>
              )}
            </section>
          </div>

          {/* ── products ── */}
          <section className={`${card} self-start`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold">Products</h2>
                <p className="text-xs text-neutral-500">{s.products.length} selling · tap a product to add a photo and description</p>
              </div>
              <button onClick={addAllInStock} className={`${pillBtn} bg-neutral-100 text-neutral-900 hover:bg-neutral-200 dark:bg-white/5 dark:text-white`}><Plus size={14} /> Add all in stock</button>
              {missingDesc > 0 && (
                <button
                  onClick={() => {
                    setS((x) => x ? { ...x, products: x.products.map((p) => { const d = catalog.find((c) => c._id === p.drug); return p.description?.trim() || !d ? p : { ...p, description: draftDescription(d, p.requiresPrescription ?? d.requiresPrescription) }; }) } : x);
                    showToast(`Drafted ${missingDesc} description${missingDesc === 1 ? "" : "s"}. Check them, then save.`, "success");
                  }}
                  className={`${pillBtn} bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-500/15 dark:text-amber-200`}
                >
                  Draft {missingDesc} missing description{missingDesc === 1 ? "" : "s"}
                </button>
              )}
            </div>
            <label className="relative mb-3 block">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search drugs by name, code or category..." className={`${input} rounded-full pl-10`} />
            </label>
            {catalog.length === 0 ? (
              <p className="py-8 text-center text-sm text-neutral-500">Your drug catalog is empty. Add drugs under <Link className="underline" href="/dashboard/pharmacy/catalog">Pharmacy catalog</Link> first.</p>
            ) : (
              <ul className="max-h-[1100px] space-y-2 overflow-y-auto pr-1">
                {rows.map((d) => {
                  const p = selected.get(d._id);
                  const open = expanded === d._id && !!p;
                  return (
                    <li key={d._id} className={`rounded-3xl border p-2.5 transition ${p ? "border-neutral-200 bg-white dark:border-white/10 dark:bg-neutral-900" : "border-transparent bg-neutral-50 dark:bg-white/[0.03]"}`}>
                      <div className="flex items-center gap-3">
                        <input type="checkbox" className="ml-1 h-4 w-4 accent-neutral-900" checked={!!p} disabled={d.isControlled} onChange={() => toggle(d)} aria-label={`Sell ${d.genericName}`} />
                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl">
                          {p?.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.image} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <DrugArt name={d.genericName} form={d.form} size={0.45} />
                          )}
                        </div>
                        <button type="button" disabled={!p} onClick={() => setExpanded(open ? null : d._id)} className="min-w-0 flex-1 text-left disabled:cursor-default">
                          <div className="truncate text-sm font-medium">{d.brandName || d.genericName} {d.strength}</div>
                          <div className="truncate text-xs text-neutral-500">
                            {d.category ?? d.form} · {d.inStock > 0 ? `${d.inStock} in stock` : <span className="text-red-500">out of stock</span>}
                            {(selected.get(d._id)?.requiresPrescription ?? d.requiresPrescription) ? " · Rx" : ""}
                            {d.isControlled ? " · controlled (can't sell online)" : ""}
                            {p && p.visible && !p.description?.trim() && <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">needs description</span>}
                          </div>
                        </button>
                        {p ? (
                          <>
                            <label className="flex items-center gap-1 rounded-full bg-neutral-100 px-3 py-1.5 text-sm dark:bg-white/5">
                              ₦<input type="number" min={0} value={p.price} onChange={(e) => patchProduct(d._id, { price: Math.max(0, Number(e.target.value) || 0) })} placeholder="e.g., 500" className="w-16 bg-transparent outline-none" aria-label="Selling price" />
                            </label>
                            <button type="button" aria-label="Product details" onClick={() => setExpanded(open ? null : d._id)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-neutral-100 dark:hover:bg-white/5"><ChevronDown size={15} className={`transition ${open ? "rotate-180" : ""}`} /></button>
                          </>
                        ) : (
                          <span className="pr-2 text-xs text-neutral-400">{naira(d.price)}</span>
                        )}
                      </div>
                      {open && p && (
                        <div className="mt-3 grid gap-3 border-t border-neutral-100 pt-3 dark:border-white/10 sm:grid-cols-[120px_minmax(0,1fr)]">
                          <div>
                            <label className="group relative grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-2xl bg-neutral-100 dark:bg-white/5">
                              {p.image ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={p.image} alt="" className="h-full w-full object-cover" />
                              ) : (
                                <span className="flex flex-col items-center gap-1 text-[11px] text-neutral-500"><Camera size={18} /> Add photo</span>
                              )}
                              {uploading === d._id && <span className="absolute inset-0 grid place-items-center bg-white/70"><Loader2 className="animate-spin" size={18} /></span>}
                              <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { void onUpload(e.target.files?.[0], d._id); e.target.value = ""; }} />
                            </label>
                            {p.image && <button type="button" onClick={() => patchProduct(d._id, { image: "" })} className="mt-1 flex items-center gap-1 text-[11px] text-neutral-500 hover:text-red-500"><X size={11} /> Remove photo</button>}
                          </div>
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2"><span className={label}>Description for customers <span className="text-red-500">*</span></span>{!p.description?.trim() && <button type="button" onClick={() => patchProduct(d._id, { description: draftDescription(d, p.requiresPrescription ?? d.requiresPrescription) })} className="text-[11px] font-semibold underline">Start from a template</button>}</div>
                            <label className="block"><textarea className={input} rows={4} value={p.description ?? ""} onChange={(e) => patchProduct(d._id, { description: e.target.value })} placeholder="e.g., Fast relief from fever and mild pain. Adults: 1–2 tablets every 6 hours. Do not exceed 8 tablets a day." /></label>
                            <ToggleSwitch checked={p.visible} onChange={(v) => patchProduct(d._id, { visible: v })} label="Show in shop" />
                            <ToggleSwitch
                              checked={p.requiresPrescription ?? d.requiresPrescription}
                              onChange={(v) => patchProduct(d._id, { requiresPrescription: v })}
                              label="Needs a prescription"
                              description={(p.requiresPrescription ?? d.requiresPrescription) ? "Customers are asked to show a prescription when they collect or receive it." : "Customers can buy this without a prescription."}
                            />
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-3 text-xs text-neutral-500">Prescription-only (Rx) items can be ordered, but you check the prescription before confirming. Controlled drugs can never be sold online. Products without a photo get colourful 3D artwork automatically.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
