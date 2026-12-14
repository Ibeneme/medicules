"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Pill, FlaskConical, Plus, X, Send } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/api/hooks";
import { useToast } from "@/contexts/toast-context";
import { useTheme } from "@/contexts/theme-context";
import { createPrescription, fetchDrugs, type PharmacyDrug, type PrescriptionItemInput } from "@/api/slices/pharmacySlice";
import { createLabRequest, fetchLabCatalog, type LabCatalogItem } from "@/api/slices/labsSlice";

/* e-Rx + Lab Cart panels for the Doctor Workspace. Both link to patientId + consultationId. */

const naira = (n?: number) => (n == null ? "" : `₦${n.toLocaleString()}`);

interface PanelProps {
  facilityId: string;
  patientId: string;
  consultationId: string | null;
}

/* ─────────────────────────── e-Prescription ─────────────────────────── */

export function ERxPanel({ facilityId, patientId, consultationId }: PanelProps) {
  const dispatch = useAppDispatch();
  const { showToast } = useToast();
  const { theme, primaryColor } = useTheme();
  const isDark = theme === "dark";

  const [search, setSearch] = useState("");
  const [drugs, setDrugs] = useState<PharmacyDrug[]>([]);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<PrescriptionItemInput[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!facilityId) return;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res: any = await dispatch(fetchDrugs({ facilityId, search: search || undefined })).unwrap();
        setDrugs((res?.data ?? res ?? []) as PharmacyDrug[]);
      } catch {
        /* ignore */
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [facilityId, search, dispatch]);

  function add(d: PharmacyDrug) {
    if (items.some((i) => i.drugId === d._id)) return;
    setItems((x) => [
      ...x,
      { drugId: d._id, name: [d.genericName, d.strength].filter(Boolean).join(" "), dosage: "", frequency: "", duration: "", quantityPrescribed: 1 },
    ]);
  }
  const patch = (i: number, p: Partial<PrescriptionItemInput>) => setItems((x) => x.map((it, j) => (j === i ? { ...it, ...p } : it)));
  const remove = (i: number) => setItems((x) => x.filter((_, j) => j !== i));

  async function send() {
    if (!items.length) return showToast("Add at least one drug", "error");
    setSaving(true);
    try {
      await dispatch(
        createPrescription({ facilityId, payload: { patientId, consultationId: consultationId || undefined, items } }),
      ).unwrap();
      showToast("Prescription sent to Pharmacy", "success");
      setItems([]);
    } catch (e: any) {
      showToast(typeof e === "string" ? e : "Could not send the prescription", "error");
    } finally {
      setSaving(false);
    }
  }

  const input = `rounded-md border px-2 py-1 text-xs outline-none ${isDark ? "bg-neutral-800 border-neutral-700 text-white" : "bg-white border-neutral-300"}`;

  return (
    <div>
      <div className="mb-2 flex items-center gap-2 font-medium">
        <Pill size={16} style={{ color: primaryColor }} /> e-Prescription
      </div>
      <input
        className={`mb-2 w-full ${input} py-1.5`}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search drug, e.g., Artemether…"
      />
      <div className="mb-3 max-h-28 overflow-auto rounded-lg border border-dashed p-1">
        {loading ? (
          <div className="flex justify-center py-3"><Loader2 size={15} className="animate-spin text-neutral-400" /></div>
        ) : drugs.length === 0 ? (
          <div className="p-2 text-center text-xs text-neutral-400">No drugs found</div>
        ) : (
          drugs.slice(0, 20).map((d) => {
            const stock = (d as any).stockValue ?? (d as any).stock;
            const out = (d as any).stockStatus === "out_of_stock";
            return (
              <button
                key={d._id}
                onClick={() => add(d)}
                disabled={out}
                className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs hover:bg-neutral-500/10 disabled:opacity-40"
              >
                <span>{d.genericName} {d.strength}</span>
                <span className="flex items-center gap-2">
                  {typeof stock === "number" && (
                    <span className={out ? "text-red-500" : stock <= (d.reorderLevel ?? 0) ? "text-yellow-600" : "text-green-600"}>{out ? "out" : `${stock} in stock`}</span>
                  )}
                  <span className="text-neutral-400">{naira(d.sellingPrice ?? d.price)}</span>
                  <Plus size={13} style={{ color: primaryColor }} />
                </span>
              </button>
            );
          })
        )}
      </div>

      {items.map((it, i) => (
        <div key={i} className="mb-1.5 rounded-lg border p-2">
          <div className="mb-1 flex items-center justify-between text-sm font-medium">
            {it.name}
            <button onClick={() => remove(i)} className="text-neutral-400 hover:text-red-500"><X size={14} /></button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <input className={input} placeholder="e.g., 1 tab" value={it.dosage} onChange={(e) => patch(i, { dosage: e.target.value })} />
            <input className={input} placeholder="e.g., BD" value={it.frequency} onChange={(e) => patch(i, { frequency: e.target.value })} />
            <input className={input} placeholder="e.g., 5 days" value={it.duration} onChange={(e) => patch(i, { duration: e.target.value })} />
            <input className={input} type="number" min={1} placeholder="e.g., 10" value={it.quantityPrescribed ?? 1} onChange={(e) => patch(i, { quantityPrescribed: Number(e.target.value) })} />
          </div>
        </div>
      ))}

      <button
        onClick={send}
        disabled={saving || items.length === 0}
        className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-medium text-white disabled:opacity-50"
        style={{ background: primaryColor }}
      >
        {saving ? <Loader2 size={15} className="animate-spin" /> : <Send size={14} />} Send to Pharmacy
      </button>
    </div>
  );
}

/* ─────────────────────────── Lab Cart ─────────────────────────── */

const COMMON_TESTS = ["MP", "Malaria", "Widal", "FBC", "Urinalysis", "E/U/Cr", "HbA1c"];

export function LabCartPanel({ facilityId, patientId, consultationId }: PanelProps) {
  const dispatch = useAppDispatch();
  const { showToast } = useToast();
  const { theme, primaryColor } = useTheme();
  const isDark = theme === "dark";

  const catalog = useAppSelector((s) => s.labs.catalog);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<LabCatalogItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (facilityId) dispatch(fetchLabCatalog({ facilityId }));
  }, [facilityId, dispatch]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return catalog.slice(0, 20);
    return catalog.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)).slice(0, 20);
  }, [catalog, search]);

  const total = cart.reduce((s, c) => s + (c.price || 0), 0);
  const addToCart = (c: LabCatalogItem) => setCart((x) => (x.some((i) => i._id === c._id) ? x : [...x, c]));
  const removeFromCart = (id: string) => setCart((x) => x.filter((c) => c._id !== id));

  async function order() {
    if (!cart.length) return showToast("Add at least one test", "error");
    setSaving(true);
    try {
      await dispatch(
        createLabRequest({ facilityId, payload: { patientId, consultationId: consultationId || undefined, testCatalogIds: cart.map((c) => c._id) } }),
      ).unwrap();
      showToast("Lab order sent — fee added to the bill", "success");
      setCart([]);
    } catch (e: any) {
      showToast(typeof e === "string" ? e : "Could not send the lab order", "error");
    } finally {
      setSaving(false);
    }
  }

  const input = `rounded-md border px-2 py-1.5 text-xs outline-none ${isDark ? "bg-neutral-800 border-neutral-700 text-white" : "bg-white border-neutral-300"}`;

  return (
    <div>
      <div className="mb-2 flex items-center gap-2 font-medium">
        <FlaskConical size={16} style={{ color: primaryColor }} /> Lab Order
      </div>

      <div className="mb-2 flex flex-wrap gap-1">
        {COMMON_TESTS.map((t) => (
          <button key={t} onClick={() => setSearch(t)} className="rounded-full border px-2 py-0.5 text-xs hover:bg-neutral-500/10">
            {t}
          </button>
        ))}
      </div>
      <input className={`mb-2 w-full ${input}`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search test, e.g., Malaria parasite…" />

      <div className="mb-3 max-h-28 overflow-auto rounded-lg border border-dashed p-1">
        {filtered.length === 0 ? (
          <div className="p-2 text-center text-xs text-neutral-400">No tests found</div>
        ) : (
          filtered.map((c) => (
            <button key={c._id} onClick={() => addToCart(c)} className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs hover:bg-neutral-500/10">
              <span>{c.name}</span>
              <span className="flex items-center gap-2 text-neutral-400">
                {naira(c.price)} <Plus size={13} style={{ color: primaryColor }} />
              </span>
            </button>
          ))
        )}
      </div>

      {cart.map((c) => (
        <div key={c._id} className="mb-1 flex items-center justify-between rounded-lg border px-2 py-1.5 text-sm">
          <span>{c.name}</span>
          <span className="flex items-center gap-2">
            <span className="text-xs text-neutral-400">{naira(c.price)}</span>
            <button onClick={() => removeFromCart(c._id)} className="text-neutral-400 hover:text-red-500"><X size={14} /></button>
          </span>
        </div>
      ))}

      {cart.length > 0 && <div className="mb-2 mt-1 text-right text-sm font-medium">Total: {naira(total)}</div>}

      <button
        onClick={order}
        disabled={saving || cart.length === 0}
        className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-medium text-white disabled:opacity-50"
        style={{ background: primaryColor }}
      >
        {saving ? <Loader2 size={15} className="animate-spin" /> : <Send size={14} />} Send to Lab
      </button>
    </div>
  );
}
