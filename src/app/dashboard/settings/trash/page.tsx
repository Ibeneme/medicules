"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, RotateCcw, Search, Trash2 } from "lucide-react";
import api, { getErrorMessage } from "@/api/services";
import { useFacilityId } from "@/hooks/useFacilityId";
import { useTheme } from "@/contexts/theme-context";
import { useToast } from "@/contexts/toast-context";
import { ActionButton, ConfirmModal, CustomDropdown, TextField, useUi, type ConfirmState } from "@/components/ui/items";

/* Trash: records deleted in the last 30 days. Owners and admins can restore them or delete them for good. */

type Item = { id: string; type: string; label: string; deletedAt: string; deletedBy: string; purgeAt: string; daysLeft: number };

export default function TrashPage() {
  const { facilityId } = useFacilityId();
  const { colors, primaryColor } = useTheme();
  const ui = useUi();
  const { showToast } = useToast();
  const [items, setItems] = useState<Item[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const base = facilityId ? `/companies/${facilityId}/trash` : null;

  const load = useCallback(async () => {
    if (!base) return;
    setLoading(true);
    try {
      const r = await api.get(base, { params: type ? { type } : {} });
      setItems(r.data.data.items);
      setTypes(r.data.data.types);
      setError(null);
    } catch (e) {
      setError(getErrorMessage(e, "Could not load the Trash"));
    } finally {
      setLoading(false);
    }
  }, [base, type]);
  useEffect(() => { void load(); }, [load]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? items.filter((i) => `${i.label} ${i.type} ${i.deletedBy}`.toLowerCase().includes(s)) : items;
  }, [items, q]);

  async function restore(it: Item) {
    if (!base) return;
    setBusyId(it.id);
    try {
      await api.post(`${base}/${it.id}/restore`);
      setItems((x) => x.filter((i) => i.id !== it.id));
      showToast(`${it.type} restored`, "success");
    } catch (e) {
      showToast(getErrorMessage(e, "Could not restore it"), "error");
    } finally {
      setBusyId(null);
    }
  }

  const askDelete = (it: Item) =>
    setConfirm({
      title: "Delete forever?",
      message: `"${it.label}" will be removed permanently. This cannot be undone.`,
      confirmLabel: "Delete forever",
      tone: "danger",
      onConfirm: async () => {
        await api.delete(`${base}/${it.id}`);
        setItems((x) => x.filter((i) => i.id !== it.id));
        showToast("Deleted forever", "success");
      },
    });

  const askEmpty = () =>
    setConfirm({
      title: "Empty the Trash?",
      message: `All ${items.length} item${items.length === 1 ? "" : "s"} will be removed permanently. This cannot be undone.`,
      confirmLabel: "Empty Trash",
      tone: "danger",
      onConfirm: async () => {
        await api.delete(base!);
        setItems([]);
        showToast("Trash emptied", "success");
      },
    });

  const border = { borderColor: colors.border };
  const fmt = (d: string) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8" style={{ color: colors.text }}>
      <Link href="/dashboard/settings" className="mb-4 inline-flex items-center gap-1.5 text-sm opacity-70 hover:opacity-100">
        <ArrowLeft size={15} /> Settings
      </Link>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trash</h1>
          <p className="mt-1 max-w-xl text-sm opacity-65">
            Deleted records stay here for 30 days. Restore anything deleted by mistake; after 30 days it is removed for good.
          </p>
        </div>
        {items.length > 0 && (
          <ActionButton variant="danger" size="sm" icon={<Trash2 size={13} />} onClick={askEmpty}>
            Empty Trash
          </ActionButton>
        )}
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_220px]">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 opacity-50" />
          <div className="[&_input]:pl-9">
            <TextField label="" value={q} onChange={setQ} placeholder="Search deleted items" />
          </div>
        </div>
        <CustomDropdown
          value={type}
          onChange={(v: string) => setType(v)}
          options={[{ value: "", label: "All types" }, ...types.map((t) => ({ value: t, label: t }))]}
          placeholder="All types"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border" style={{ ...border, backgroundColor: colors.shadeBg }}>
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm opacity-60"><Loader2 size={16} className="animate-spin" /> Loading…</div>
        ) : error ? (
          <div className="p-10 text-center text-sm text-red-500">{error}</div>
        ) : shown.length === 0 ? (
          <div className="p-12 text-center">
            <Trash2 size={28} className="mx-auto opacity-30" />
            <p className="mt-3 text-sm font-semibold">{items.length ? "Nothing matches your search" : "The Trash is empty"}</p>
            <p className="mt-1 text-xs opacity-60">Deleted tasks, vital signs, roles, shifts, feedback and notes appear here.</p>
          </div>
        ) : (
          <ul className="divide-y" style={border}>
            {shown.map((it) => {
              const soon = it.daysLeft <= 3;
              return (
                <li key={it.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center" style={border}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold">{it.label}</span>
                      <span className="rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: `${primaryColor}1a`, color: primaryColor }}>{it.type}</span>
                    </div>
                    <div className="mt-0.5 text-xs opacity-60">Deleted by {it.deletedBy} · {fmt(it.deletedAt)}</div>
                  </div>
                  <span
                    className="w-fit rounded-full px-2.5 py-1 text-[11px] font-semibold"
                    style={{ backgroundColor: soon ? "#ef44441f" : "rgba(150,150,150,0.15)", color: soon ? "#ef4444" : undefined }}
                  >
                    {it.daysLeft === 0 ? "Purges today" : `Purges in ${it.daysLeft} day${it.daysLeft === 1 ? "" : "s"}`}
                  </span>
                  <div className="flex gap-2">
                    <ActionButton size="sm" variant="secondary" icon={<RotateCcw size={13} />} loading={busyId === it.id} onClick={() => restore(it)}>
                      Restore
                    </ActionButton>
                    <ActionButton size="sm" variant="ghost" icon={<Trash2 size={13} />} onClick={() => askDelete(it)} className="text-red-500">
                      Delete forever
                    </ActionButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmModal
        state={confirm}
        busy={confirmBusy}
        ui={ui}
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          if (!confirm) return;
          setConfirmBusy(true);
          try {
            await confirm.onConfirm();
            setConfirm(null);
          } catch (e) {
            showToast(getErrorMessage(e, "Something went wrong"), "error");
          } finally {
            setConfirmBusy(false);
          }
        }}
      />
    </div>
  );
}
