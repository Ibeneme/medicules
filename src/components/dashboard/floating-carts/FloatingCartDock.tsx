"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useMotionValue } from "framer-motion";
import { ShoppingCart, X } from "lucide-react";
import { useTheme } from "@/contexts/theme-context";
import { useAppSelector } from "@/api/hooks";
import { useFloatingCarts, type CartBucket, type CartKind } from "@/hooks/useFloatingCarts";
import { getJsonCookie, setJsonCookie } from "@/utils/cookies";

/* ───────────────────────── position persistence ───────────────────────── */

function posKey(userId: string) {
  return `emr_floating_carts_pos_${userId || "anon"}`;
}

function loadPos(userId: string): { x: number; y: number } {
  if (typeof window === "undefined") return { x: 0, y: 0 };
  try {
    const parsed = getJsonCookie<{ x: number; y: number }>(posKey(userId));
    if (!parsed) return { x: 0, y: 0 };
    return { x: Number(parsed.x) || 0, y: Number(parsed.y) || 0 };
  } catch {
    return { x: 0, y: 0 };
  }
}

function savePos(userId: string, pos: { x: number; y: number }) {
  if (typeof window === "undefined") return;
  try {
    setJsonCookie(posKey(userId), pos, { category: "preferences" });
  } catch {
    /* best effort */
  }
}

/* ───────────────────────── per-cart appearance ───────────────────────── */

const isLight = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
};

interface CartSpec {
  kind: CartKind;
  label: string;
  icon: typeof ShoppingCart;
  bg: string;
  fg: string;
}

// Every cart is a literal "cart" icon — only the background + icon colour change per department,
// per the requested scheme: consultation = brand primary, pharmacy = green/white, labs & radiology
// = yellow/black (same look, kept as separate carts so each department stays organized on its own).
function buildSpecs(primaryColor: string): CartSpec[] {
  const primary = /^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : "#29AB29";
  return [
    { kind: "consultation", label: "Open consultations", icon: ShoppingCart, bg: primary, fg: isLight(primary) ? "#111111" : "#FFFFFF" },
    { kind: "pharmacy", label: "Prescriptions", icon: ShoppingCart, bg: "#16A34A", fg: "#FFFFFF" },
    { kind: "labs", label: "Lab results", icon: ShoppingCart, bg: "#FACC15", fg: "#111111" },
    { kind: "radiology", label: "Radiology results", icon: ShoppingCart, bg: "#FACC15", fg: "#111111" },
  ];
}

function timeAgo(iso?: string) {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

/* ───────────────────────── sheet ───────────────────────── */

function CartSheet({
  spec,
  bucket,
  isDark,
  onClose,
}: {
  spec: CartSpec;
  bucket: CartBucket;
  isDark: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const card = isDark ? "#131313" : "#FFFFFF";
  const inner = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)";
  const text = isDark ? "#FFFFFF" : "#111111";
  const Icon = spec.icon;

  return (
    <motion.div
      className="fixed inset-0 flex items-end justify-center bg-black/40 backdrop-blur-sm"
      style={{ zIndex: 2147483647 }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        className="w-full max-w-lg rounded-t-[28px] p-5 pb-6 max-h-[75vh] overflow-y-auto"
        style={{ backgroundColor: card, color: text }}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 320 }}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full opacity-30" style={{ backgroundColor: text }} />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: spec.bg, color: spec.fg }}
            >
              <Icon size={16} />
            </span>
            <div>
              <h3 className="text-sm font-semibold tracking-tight">{spec.label}</h3>
              <p className="text-[11px] opacity-55">{bucket.count} waiting</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full opacity-70 hover:opacity-100"
            style={{ backgroundColor: inner }}
          >
            <X size={15} />
          </button>
        </div>

        <div className="mt-4 space-y-1.5">
          {bucket.items.length === 0 ? (
            <p className="py-6 text-center text-xs opacity-55">Nothing here right now.</p>
          ) : (
            bucket.items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onClose();
                  router.push(item.href);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition hover:opacity-90"
                style={{ backgroundColor: inner }}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.title}</p>
                  {item.subtitle && <p className="truncate text-[11px] opacity-60">{item.subtitle}</p>}
                </div>
                <span className="shrink-0 text-[10px] opacity-50">{timeAgo(item.time)}</span>
              </button>
            ))
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ───────────────────────── dock ───────────────────────── */

export function FloatingCartDock() {
  const { theme, colors } = useTheme();
  const isDark = theme === "dark";
  const user = useAppSelector((s) => s.auth.user) as { _id?: string; id?: string } | null;
  const userId = user?._id || user?.id || "";
  const { buckets } = useFloatingCarts();

  const specs = useMemo(() => buildSpecs(colors?.primary || "#29AB29"), [colors?.primary]);
  const visible = specs.filter((s) => buckets[s.kind].count > 0);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const draggedRef = useRef(false);
  const [openSheet, setOpenSheet] = useState<CartKind | null>(null);

  useEffect(() => {
    const saved = loadPos(userId);
    x.set(saved.x);
    y.set(saved.y);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (visible.length === 0) return null;

  const activeSpec = openSheet ? specs.find((s) => s.kind === openSheet) : null;

  return (
    <>
      <motion.div
        drag
        dragMomentum={false}
        style={{ x, y, zIndex: 2147483646 }}
        onPointerDown={() => {
          // reset at the start of every gesture — a plain click never fires onDragStart, so
          // this is the only reliable place to clear a "drag" flag left over from a previous drag
          draggedRef.current = false;
        }}
        onDrag={(_, info) => {
          if (Math.abs(info.offset.x) > 4 || Math.abs(info.offset.y) > 4) draggedRef.current = true;
        }}
        onDragEnd={() => {
          savePos(userId, { x: x.get(), y: y.get() });
        }}
        className="fixed bottom-[84px] right-6 flex flex-col items-end gap-3 [touch-action:none] sm:bottom-[104px]" /* sits above the Help button (20px / 40px from the bottom) */
      >
        {visible.map((spec) => {
          const bucket = buckets[spec.kind];
          const Icon = spec.icon;
          return (
            <button
              key={spec.kind}
              type="button"
              onClick={() => {
                if (draggedRef.current) return;
                setOpenSheet(spec.kind);
              }}
              className="relative flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition hover:scale-105 active:scale-95"
              style={{ backgroundColor: spec.bg, color: spec.fg, boxShadow: "0 6px 20px rgba(0,0,0,0.25)" }}
              title={spec.label}
            >
              <Icon size={22} />
              <span
                className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white"
                style={{ backgroundColor: "#EF4444" }}
              >
                {bucket.count > 99 ? "99+" : bucket.count}
              </span>
            </button>
          );
        })}
      </motion.div>

      <AnimatePresence>
        {activeSpec && (
          <CartSheet
            spec={activeSpec}
            bucket={buckets[activeSpec.kind]}
            isDark={isDark}
            onClose={() => setOpenSheet(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

export default FloatingCartDock;
