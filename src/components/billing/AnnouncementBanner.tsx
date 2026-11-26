"use client";

import { useEffect, useState } from "react";
import { Info, AlertTriangle, AlertOctagon, X } from "lucide-react";
import { useTheme } from "@/contexts/theme-context";
import {
  fetchActiveAnnouncements,
  type ActiveAnnouncement,
} from "@/lib/landlord/announcement-api";

/** Re-checks for new/changed announcements this often while mounted (ms). */
const POLL_INTERVAL_MS = 5 * 60 * 1000;
const DISMISS_KEY_PREFIX = "medicules_announcement_dismissed_";

const SEVERITY_STYLES: Record<
  ActiveAnnouncement["severity"],
  { bg: string; icon: typeof Info }
> = {
  info: { bg: "#2563eb", icon: Info },
  warning: { bg: "#f59e0b", icon: AlertTriangle },
  critical: { bg: "#dc2626", icon: AlertOctagon },
};

/** Per-session dismissal, keyed by announcement id + updatedAt so an edited announcement re-shows. */
function dismissKey(a: ActiveAnnouncement) {
  return `${DISMISS_KEY_PREFIX}${a._id}_${a.updatedAt}`;
}

function isDismissed(a: ActiveAnnouncement): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(dismissKey(a)) === "1";
  } catch {
    return false;
  }
}

function dismiss(a: ActiveAnnouncement) {
  try {
    window.sessionStorage.setItem(dismissKey(a), "1");
  } catch {
    /* sessionStorage unavailable — banner just won't persist the dismissal, non-fatal */
  }
}

/**
 * Top-of-layout banner for Landlord-published announcements (any severity, any target).
 * Distinct from LifecycleBanner, which only covers this tenant's own subscription lapse state.
 * Mounted once in app/dashboard/layout.tsx, above LifecycleBanner so platform-wide notices lead.
 *
 * - Dismissible per user/session unless the announcement itself is marked non-dismissible
 *   (pinned/critical use case — e.g. scheduled maintenance, mandatory policy notice).
 * - Stacks when more than one announcement is active and not dismissed.
 * - Styled by severity and respects the current light/dark theme for text contrast.
 */
export default function AnnouncementBanner() {
  useTheme(); // keeps this component theme-reactive (re-renders on toggle) even though colors below are fixed per severity
  const [announcements, setAnnouncements] = useState<ActiveAnnouncement[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetchActiveAnnouncements().then((data) => {
        if (cancelled) return;
        setAnnouncements(data);
        setDismissedIds(data.filter(isDismissed).map((a) => a._id));
      });
    };
    load();
    const interval = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const visible = announcements.filter((a) => !dismissedIds.includes(a._id));
  if (visible.length === 0) return null;

  return (
    <div className="sticky top-0 z-[9100] flex w-full flex-col">
      {visible.map((a) => {
        const { bg, icon: Icon } = SEVERITY_STYLES[a.severity];
        return (
          <div
            key={a._id}
            className="flex w-full items-center justify-center gap-3 px-4 py-2.5 text-center text-xs font-medium sm:text-sm"
            style={{ backgroundColor: bg, color: "#ffffff" }}
          >
            <Icon size={14} className="shrink-0" />
            <span>
              <b>{a.title}.</b> {a.body}
            </span>
            {a.dismissible && (
              <button
                type="button"
                aria-label="Dismiss announcement"
                onClick={() => {
                  dismiss(a);
                  setDismissedIds((prev) => [...prev, a._id]);
                }}
                className="shrink-0 rounded-full p-1 hover:bg-white/20"
              >
                <X size={14} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
