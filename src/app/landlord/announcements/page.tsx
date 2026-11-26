"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Megaphone, Plus, Trash2 } from "lucide-react";
import { landlordApi } from "@/lib/landlord/landlord-api";
import { useTheme } from "@/contexts/theme-context";
import {
  ConfirmModal,
  CustomDropdown,
  ToggleSwitch,
  type ConfirmState,
} from "@/components/ui/items";

type Announcement = {
  _id: string;
  title: string;
  body: string;
  severity: "info" | "warning" | "critical";
  targetType: string;
  isActive: boolean;
  /** When false, the tenant-facing banner can't be dismissed — pinned/critical use case. */
  dismissible: boolean;
};

const SEVERITY_OPTIONS: { value: Announcement["severity"]; label: string }[] = [
  { value: "info", label: "Info" },
  { value: "warning", label: "Warning" },
  { value: "critical", label: "Critical" },
];

const SEVERITY_BADGE: Record<
  Announcement["severity"],
  { bg: string; text: string; label: string }
> = {
  info: { bg: "rgba(34, 197, 94, 0.14)", text: "#16a34a", label: "Info" },
  warning: {
    bg: "rgba(245, 158, 11, 0.16)",
    text: "#d97706",
    label: "Warning",
  },
  critical: {
    bg: "rgba(239, 68, 68, 0.16)",
    text: "#dc2626",
    label: "Critical",
  },
};

export default function AnnouncementsPage() {
  const { colors, theme } = useTheme();
  const isDark = theme === "dark";

  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [severity, setSeverity] = useState<Announcement["severity"]>("info");
  const [pinned, setPinned] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await landlordApi.get("/announcements");
      setItems(res.data?.data ?? []);
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(true);
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim() || publishing) return;

    setPublishing(true);
    try {
      await landlordApi.post("/announcements", {
        title: title.trim(),
        body: body.trim(),
        severity,
        targetType: "all",
        dismissible: !pinned,
      });
      setTitle("");
      setBody("");
      setSeverity("info");
      setPinned(false);
      await load(false);
    } finally {
      setPublishing(false);
    }
  }

  async function toggle(id: string, isActive: boolean) {
    if (togglingId) return;
    setTogglingId(id);
    try {
      await landlordApi.patch(`/announcements/${id}/toggle`, {
        isActive: !isActive,
      });
      await load(false);
    } finally {
      setTogglingId(null);
    }
  }

  function remove(id: string, announcementTitle: string) {
    setConfirm({
      title: "Delete announcement",
      message: `Delete "${announcementTitle}"? This can't be undone.`,
      confirmLabel: "Delete",
      tone: "danger",
      onConfirm: async () => {
        setBusy(true);
        try {
          await landlordApi.delete(`/announcements/${id}`);
          setConfirm(null);
          await load(false);
        } finally {
          setBusy(false);
        }
      },
    });
  }

  const mutedText = isDark ? "#9ca3af" : "#6b7280";
  const subtleSurface = isDark ? "#1c1c1e" : "#f3f4f6";
  const isFormReady = Boolean(title.trim() && body.trim() && !publishing);

  const modalUi = {
    isDark,
    page: colors.bg,
    card: colors.shadeBg,
    inner: subtleSurface,
    text: colors.text,
    border: "transparent",
  };

  return (
    <div
      className="min-h-screen w-full px-6 py-7 sm:px-10"
      style={{ backgroundColor: colors.bg, color: colors.text }}
    >
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Page Header + Description */}
        <header className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">
            Announcements
          </h1>
          <p className="text-sm" style={{ color: mutedText }}>
            Broadcast updates, maintenance notices, and alerts to everyone
            across the platform.
          </p>
        </header>

        {/* Composer Card */}
        <section
          className="rounded-3xl p-6 sm:p-7"
          style={{
            backgroundColor: colors.shadeBg,
            boxShadow: !isDark ? "0 8px 28px rgba(17, 24, 39, 0.045)" : "none",
          }}
        >
          <div className="mb-5 flex items-center gap-2.5 text-base font-semibold">
            <Megaphone size={18} style={{ color: colors.primary }} />
            <span>New Broadcast</span>
          </div>

          <form onSubmit={create} className="flex flex-col gap-4">
            <input
              type="text"
              placeholder="Title"
              value={title}
              disabled={publishing}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-2xl px-4 py-3.5 text-sm outline-none transition disabled:opacity-60"
              style={{
                backgroundColor: subtleSurface,
                color: colors.text,
              }}
            />

            <textarea
              placeholder="Message"
              value={body}
              disabled={publishing}
              onChange={(e) => setBody(e.target.value)}
              rows={4}
              className="w-full resize-none rounded-2xl px-4 py-3.5 text-sm outline-none transition disabled:opacity-60"
              style={{
                backgroundColor: subtleSurface,
                color: colors.text,
              }}
            />

            <div className="flex items-center justify-between gap-4 pt-1">
              <span className="text-sm" style={{ color: mutedText }}>
                Severity
              </span>
              <div
                className={`min-w-[150px] ${publishing ? "pointer-events-none opacity-60" : ""}`}
              >
                <CustomDropdown
                  value={severity}
                  options={SEVERITY_OPTIONS}
                  onChange={(val: string) =>
                    setSeverity(val as Announcement["severity"])
                  }
                  colors={colors}
                  isDark={isDark}
                  border="transparent"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="text-sm" style={{ color: colors.text }}>
                  Pin (not dismissible)
                </span>
                <p className="text-xs" style={{ color: mutedText }}>
                  Staff can&apos;t close the banner until you disable it —
                  use for critical or mandatory notices.
                </p>
              </div>
              <ToggleSwitch
                checked={pinned}
                onChange={() => setPinned((prev) => !prev)}
                label={pinned ? "Pinned" : "Dismissible"}
              />
            </div>

            <button
              type="submit"
              disabled={!isFormReady}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-medium transition disabled:cursor-not-allowed"
              style={{
                backgroundColor: isFormReady
                  ? colors.primary
                  : "rgba(34, 197, 94, 0.28)",
                color: isFormReady
                  ? (colors.invertedText ?? "#ffffff")
                  : "#ffffff",
              }}
            >
              {publishing ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Publishing...</span>
                </>
              ) : (
                <>
                  <Plus size={15} />
                  <span>Publish (everyone)</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Announcements List / Loading / Empty State */}
        {loading ? (
          <div
            className="flex items-center justify-center gap-2.5 rounded-3xl px-6 py-10 text-sm"
            style={{
              backgroundColor: colors.shadeBg,
              color: mutedText,
              boxShadow: !isDark
                ? "0 8px 28px rgba(17, 24, 39, 0.045)"
                : "none",
            }}
          >
            <Loader2
              size={17}
              className="animate-spin"
              style={{ color: colors.primary }}
            />
            <span>Loading announcements...</span>
          </div>
        ) : items.length === 0 ? (
          <div
            className="rounded-3xl px-6 py-9 text-center text-sm"
            style={{
              backgroundColor: colors.shadeBg,
              color: mutedText,
              boxShadow: !isDark
                ? "0 8px 28px rgba(17, 24, 39, 0.045)"
                : "none",
            }}
          >
            No announcements yet.
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {items.map((a) => {
              const badge = SEVERITY_BADGE[a.severity];
              const isToggling = togglingId === a._id;

              return (
                <article
                  key={a._id}
                  className="rounded-3xl p-5 sm:p-6"
                  style={{
                    backgroundColor: colors.shadeBg,
                    boxShadow: !isDark
                      ? "0 8px 28px rgba(17, 24, 39, 0.045)"
                      : "none",
                  }}
                >
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-semibold">{a.title}</h2>
                      <span
                        className="rounded-full px-2.5 py-0.5 text-xs font-medium"
                        style={{ backgroundColor: badge.bg, color: badge.text }}
                      >
                        {badge.label}
                      </span>
                      {!a.dismissible && (
                        <span
                          className="rounded-full px-2.5 py-0.5 text-xs font-medium"
                          style={{
                            backgroundColor: subtleSurface,
                            color: mutedText,
                          }}
                        >
                          Pinned
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {isToggling && (
                        <Loader2
                          size={13}
                          className="animate-spin"
                          style={{ color: colors.primary }}
                        />
                      )}
                      <ToggleSwitch
                        checked={a.isActive}
                        onChange={() => {
                          if (!isToggling) void toggle(a._id, a.isActive);
                        }}
                        label={a.isActive ? "Active" : "Disabled"}
                      />
                    </div>
                  </div>

                  <p
                    className="mb-4 whitespace-pre-line text-sm leading-relaxed"
                    style={{ color: mutedText }}
                  >
                    {a.body}
                  </p>

                  <div className="flex items-center gap-3 text-xs font-medium">
                    <button
                      type="button"
                      disabled={isToggling}
                      onClick={() => toggle(a._id, a.isActive)}
                      className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 transition disabled:opacity-50"
                      style={{
                        backgroundColor: subtleSurface,
                        color: colors.primary,
                      }}
                    >
                      {isToggling && (
                        <Loader2 size={12} className="animate-spin" />
                      )}
                      <span>
                        {isToggling
                          ? "Updating..."
                          : a.isActive
                            ? "Disable"
                            : "Enable"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => remove(a._id, a.title)}
                      className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 transition disabled:opacity-50"
                      style={{
                        backgroundColor: "rgba(239, 68, 68, 0.1)",
                        color: "#dc2626",
                      }}
                    >
                      <Trash2 size={12} />
                      <span>Delete</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Short Usage Guide */}
        <section
          className="rounded-3xl p-5 sm:p-6"
          style={{
            backgroundColor: colors.shadeBgSecond,
          }}
        >
          <h2 className="mb-2 text-sm font-semibold">How Announcements Work</h2>
          <ul
            className="space-y-1.5 text-xs leading-relaxed"
            style={{ color: mutedText }}
          >
            <li>
              <strong style={{ color: colors.text }}>Publish:</strong> Enter a
              title and message, pick a severity level using the dropdown, and
              submit to notify everyone.
            </li>
            <li>
              <strong style={{ color: colors.text }}>
                Toggle Active / Disabled:
              </strong>{" "}
              Flip the status switch or click Disable/Enable anytime without
              losing history.
            </li>
            <li>
              <strong style={{ color: colors.text }}>Delete:</strong>{" "}
              Permanently remove outdated or accidental announcements via the
              confirmation modal.
            </li>
          </ul>
        </section>
      </div>

      <ConfirmModal
        ui={modalUi}
        state={confirm}
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) void confirm.onConfirm();
        }}
      />
    </div>
  );
}
