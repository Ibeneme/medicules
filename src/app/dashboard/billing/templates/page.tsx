"use client";

import { useEffect, useState } from "react";
import { LayoutTemplate, Plus, Trash2, X } from "lucide-react";
import { useAppDispatch } from "@/api/hooks";
import { useBilling } from "@/hooks/useBilling";
import { useAccess } from "@/hooks/useAccess";
import { useToast } from "@/contexts/toast-context";
import { createTemplate, deleteTemplate, fetchTemplates, type BillTemplate } from "@/api/slices/cartsSlice";
import { DEPARTMENT_LABELS, BILLING_DEPARTMENTS, type BillingDepartment } from "@/api/slices";
import { ItemPicker } from "@/components/dashboard/billing/pickers";
import {
  Alert, BillingPage, EmptyBox, FormField, GhostButton, PrimaryButton, SectionCard, SelectInput, TextInput, useBillingUI,
} from "@/components/dashboard/billing/BillingUI";

export default function TemplatesPage() {
  const dispatch = useAppDispatch();
  const { facilityId, money } = useBilling();
  const { can } = useAccess();
  const { ui } = useBillingUI();
  const { showToast } = useToast();
  const canManage = can("billing.manage");

  const [templates, setTemplates] = useState<BillTemplate[]>([]);
  const [deptFilter, setDeptFilter] = useState<BillingDepartment | "">("");
  const [loading, setLoading] = useState(true);

  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [department, setDepartment] = useState<BillingDepartment>("theater");
  const [lines, setLines] = useState<Array<{ itemId: string; name: string; quantity: number }>>([]);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    dispatch(fetchTemplates({ facilityId, department: deptFilter || undefined }))
      .then((r: any) => setTemplates(r.payload?.data ?? []))
      .finally(() => setLoading(false));
  };
  useEffect(() => { if (facilityId) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [facilityId, deptFilter]);

  const addLine = (item: { itemId: string; name: string }) =>
    setLines((ls) => (ls.some((l) => l.itemId === item.itemId) ? ls : [...ls, { itemId: item.itemId, name: item.name, quantity: 1 }]));
  const removeLine = (itemId: string) => setLines((ls) => ls.filter((l) => l.itemId !== itemId));
  const setQty = (itemId: string, q: number) => setLines((ls) => ls.map((l) => (l.itemId === itemId ? { ...l, quantity: Math.max(1, q) } : l)));

  const save = async () => {
    if (!name.trim() || !lines.length) return;
    setSaving(true);
    try {
      await dispatch(createTemplate({ facilityId, name: name.trim(), department, lines: lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity })) })).unwrap();
      showToast("Template saved", "success");
      setShowNew(false); setName(""); setLines([]);
      load();
    } catch (e) {
      showToast(typeof e === "string" ? e : "Could not save the template", "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Remove this template?")) return;
    await dispatch(deleteTemplate({ facilityId, id })).unwrap().catch(() => showToast("Could not remove the template", "error"));
    load();
  };

  return (
    <BillingPage
      title="Bill & order templates"
      icon={LayoutTemplate}
      description="Reusable bundles (surgical packs, emergency kits, ward admission bundles) — load one onto a cart with one click."
      actions={canManage ? <PrimaryButton icon={Plus} onClick={() => setShowNew((v) => !v)}>{showNew ? "Cancel" : "New template"}</PrimaryButton> : undefined}
    >
      {showNew && canManage && (
        <SectionCard title="New template">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Name">
              <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={200} placeholder="e.g. Appendectomy pack" />
            </FormField>
            <FormField label="Department">
              <SelectInput value={department} onChange={(v) => setDepartment(v as BillingDepartment)} options={BILLING_DEPARTMENTS.map((d) => ({ value: d, label: DEPARTMENT_LABELS[d] }))} />
            </FormField>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase opacity-55">Pick items</p>
              <ItemPicker onAdd={addLine} />
            </div>
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase opacity-55">Template lines ({lines.length})</p>
              {lines.length === 0 ? (
                <p className="text-[11px] opacity-50">Add items from the catalog on the left.</p>
              ) : (
                <div className="space-y-1.5">
                  {lines.map((l) => (
                    <div key={l.itemId} className="flex items-center gap-2 rounded-xl p-2.5" style={{ backgroundColor: ui.inner }}>
                      <span className="min-w-0 flex-1 truncate text-sm">{l.name}</span>
                      <input value={l.quantity} onChange={(e) => setQty(l.itemId, Number(e.target.value.replace(/\D/g, "")) || 1)} className="h-7 w-12 rounded-lg text-center text-xs outline-none" style={{ backgroundColor: ui.card, color: ui.text }} />
                      <button type="button" onClick={() => removeLine(l.itemId)} className="rounded-lg p-1 text-red-500"><X size={13} /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <PrimaryButton onClick={save} disabled={!name.trim() || !lines.length || saving}>{saving ? "Saving…" : "Save template"}</PrimaryButton>
          </div>
        </SectionCard>
      )}

      <SectionCard
        title="Templates"
        right={<SelectInput value={deptFilter} onChange={(v) => setDeptFilter(v as BillingDepartment | "")} options={[{ value: "", label: "All departments" }, ...BILLING_DEPARTMENTS.map((d) => ({ value: d, label: DEPARTMENT_LABELS[d] }))]} />}
      >
        {!loading && templates.length === 0 && <EmptyBox icon={LayoutTemplate} title="No templates yet" hint="Create one above, or filter a different department." />}
        {templates.length > 0 && (
          <div className="space-y-2">
            {templates.map((t) => (
              <div key={t._id} className="flex items-center gap-3 rounded-2xl p-3" style={{ backgroundColor: ui.inner }}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{t.name}</p>
                  <p className="text-[11px] opacity-55">{DEPARTMENT_LABELS[t.department]} · {t.lines.length} item(s)</p>
                </div>
                {canManage && <GhostButton icon={Trash2} danger onClick={() => remove(t._id)}>Remove</GhostButton>}
              </div>
            ))}
          </div>
        )}
      </SectionCard>
      <Alert tone="info">Load a template onto a bill from the <b>New sale</b> page (surgical/emergency/ward carts) — it re-prices from the live catalog every time.</Alert>
    </BillingPage>
  );
}
