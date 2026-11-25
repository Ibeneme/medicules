"use client";

import { useEffect, useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useLandlordUI, Card, PageHeader, Input, PrimaryButton, ConfirmModal, type ConfirmState } from "@/components/landlord/LandlordUI";

type Group = { _id: string; name: string; description?: string; mode: "filter" | "manual" };

export default function MailGroupsPage() {
  const ui = useLandlordUI();
  const [groups, setGroups] = useState<Group[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [rolesCsv, setRolesCsv] = useState("");
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [busy, setBusy] = useState(false);

  function load() {
    landlordApi.get("/mail-groups").then((res) => setGroups(res.data.data));
  }
  useEffect(load, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await landlordApi.post("/mail-groups", {
      name,
      description: description || undefined,
      mode: "filter",
      filter: { roles: rolesCsv ? rolesCsv.split(",").map((r) => r.trim()).filter(Boolean) : [] },
    });
    setName("");
    setDescription("");
    setRolesCsv("");
    load();
  }

  async function exportGroup(id: string, groupName: string) {
    const res = await landlordApi.get(`/mail-groups/${id}/export`);
    const emails: string[] = res.data.data.emails;
    const blob = new Blob([emails.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${groupName.replace(/\s+/g, "-").toLowerCase()}-emails.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function remove(id: string, groupName: string) {
    setConfirm({
      title: "Delete mail group",
      message: `Delete "${groupName}"? This can't be undone.`,
      confirmLabel: "Delete",
      tone: "danger",
      onConfirm: async () => {
        setBusy(true);
        try {
          await landlordApi.delete(`/mail-groups/${id}`);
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
      <PageHeader ui={ui} title="Mail Groups" />

      <Card ui={ui} className="mb-8">
        <form onSubmit={create} className="flex flex-col gap-3">
          <div className="flex gap-3">
            <Input ui={ui} placeholder="Group name" value={name} onChange={(e) => setName(e.target.value)} className="flex-1" />
            <Input
              ui={ui}
              placeholder="Roles (comma-separated, blank = all)"
              value={rolesCsv}
              onChange={(e) => setRolesCsv(e.target.value)}
              className="flex-1"
            />
          </div>
          <Input ui={ui} placeholder="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="w-fit">
            <PrimaryButton ui={ui} type="submit">
              <span className="flex items-center gap-2">
                <Plus size={14} /> Create group
              </span>
            </PrimaryButton>
          </div>
        </form>
      </Card>

      <div className="flex flex-col gap-2">
        {groups.map((g) => (
          <Card key={g._id} ui={ui} className="!p-4 flex items-center justify-between">
            <div>
              <div className="font-medium">{g.name}</div>
              {g.description && (
                <div className="text-xs" style={{ color: ui.muted }}>
                  {g.description}
                </div>
              )}
            </div>
            <div className="flex gap-3">
              <button onClick={() => exportGroup(g._id, g.name)} className="flex items-center gap-1 text-xs font-semibold underline" style={{ color: ui.primary }}>
                <Download size={12} /> Export CSV
              </button>
              <button onClick={() => remove(g._id, g.name)} className="flex items-center gap-1 text-xs font-semibold underline" style={{ color: "#ef4444" }}>
                <Trash2 size={12} /> Delete
              </button>
            </div>
          </Card>
        ))}
        {groups.length === 0 && (
          <div className="text-sm" style={{ color: ui.muted }}>
            No mail groups yet.
          </div>
        )}
      </div>

      <ConfirmModal ui={ui} state={confirm} busy={busy} onCancel={() => setConfirm(null)} />
    </div>
  );
}
