"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useLandlordUI, Card, PageHeader, Input, PrimaryButton, Pill, ConfirmModal, type ConfirmState } from "@/components/landlord/LandlordUI";

type Announcement = {
  _id: string;
  title: string;
  body: string;
  severity: "info" | "warning" | "critical";
  targetType: string;
  isActive: boolean;
};

export default function AnnouncementsPage() {
  const ui = useLandlordUI();
  const [items, setItems] = useState<Announcement[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [severity, setSeverity] = useState<"info" | "warning" | "critical">("info");
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [busy, setBusy] = useState(false);

  function load() {
    landlordApi.get("/announcements").then((res) => setItems(res.data.data));
  }
  useEffect(load, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    await landlordApi.post("/announcements", { title, body, severity, targetType: "all", dismissible: true });
    setTitle("");
    setBody("");
    setSeverity("info");
    load();
  }

  async function toggle(id: string, isActive: boolean) {
    await landlordApi.patch(`/announcements/${id}/toggle`, { isActive: !isActive });
    load();
  }

  function remove(id: string, title: string) {
    setConfirm({
      title: "Delete announcement",
      message: `Delete "${title}"? This can't be undone.`,
      confirmLabel: "Delete",
      tone: "danger",
      onConfirm: async () => {
        setBusy(true);
        try {
          await landlordApi.delete(`/announcements/${id}`);
          setConfirm(null);
          load();
        } finally {
          setBusy(false);
        }
      },
    });
  }

  return (
    <div className="max-w-3xl">
      <PageHeader ui={ui} title="Announcements" />

      <Card ui={ui} className="mb-8">
        <form onSubmit={create} className="flex flex-col gap-3">
          <Input ui={ui} placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea
            placeholder="Message"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            className="rounded-xl border px-3 py-2 text-sm outline-none"
            style={{ backgroundColor: ui.inner, borderColor: ui.border, color: ui.text }}
          />
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value as any)}
            className="w-fit rounded-xl border px-3 py-2 text-sm outline-none"
            style={{ backgroundColor: ui.inner, borderColor: ui.border, color: ui.text }}
          >
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
          <div className="w-fit">
            <PrimaryButton ui={ui} type="submit">
              <span className="flex items-center gap-2">
                <Plus size={14} /> Publish (everyone)
              </span>
            </PrimaryButton>
          </div>
        </form>
      </Card>

      <div className="flex flex-col gap-2">
        {items.map((a) => (
          <Card key={a._id} ui={ui} className="!p-4">
            <div className="mb-1 flex items-center justify-between">
              <div className="flex items-center gap-2 font-medium">
                {a.title}
                <Pill ui={ui} tone={a.severity}>
                  {a.severity}
                </Pill>
              </div>
              <span className="text-xs" style={{ color: ui.muted }}>
                {a.isActive ? "Active" : "Disabled"}
              </span>
            </div>
            <div className="mb-2 text-sm" style={{ color: ui.muted }}>
              {a.body}
            </div>
            <div className="flex gap-3 text-xs">
              <button onClick={() => toggle(a._id, a.isActive)} className="underline" style={{ color: ui.primary }}>
                {a.isActive ? "Disable" : "Enable"}
              </button>
              <button onClick={() => remove(a._id, a.title)} className="flex items-center gap-1 underline" style={{ color: "#ef4444" }}>
                <Trash2 size={12} /> Delete
              </button>
            </div>
          </Card>
        ))}
        {items.length === 0 && (
          <div className="text-sm" style={{ color: ui.muted }}>
            No announcements yet.
          </div>
        )}
      </div>

      <ConfirmModal ui={ui} state={confirm} busy={busy} onCancel={() => setConfirm(null)} />
    </div>
  );
}
