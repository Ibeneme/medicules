"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Search, X } from "lucide-react";

/* Custom select, date picker and month picker: soft white popovers, keyboard friendly.
   Values are plain strings ("YYYY-MM-DD" for dates, "YYYY-MM" for months). */

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const k = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, [open, close]);
  return ref;
}

const trigger =
  "flex w-full items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3.5 py-2.5 text-left text-sm text-neutral-900 shadow-[0_1px_2px_rgba(0,0,0,.03)] outline-none transition hover:border-neutral-300 focus-visible:ring-2 focus-visible:ring-neutral-300 dark:border-white/10 dark:bg-neutral-900 dark:text-white";
const pop = "absolute z-[90] mt-2 overflow-hidden rounded-2xl border border-neutral-200 bg-white text-neutral-900 shadow-[0_12px_40px_rgba(0,0,0,.12)] dark:border-white/10 dark:bg-neutral-900 dark:text-white";

export type Option = { value: string; label: string; hint?: string; disabled?: boolean };

export function Select({
  value,
  onChange,
  options,
  placeholder = "Select...",
  label,
  className = "",
  searchable,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Option[];
  placeholder?: string;
  label?: string;
  className?: string;
  searchable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const ref = useOutside(open, () => setOpen(false));
  const current = options.find((o) => o.value === value);
  const showSearch = searchable ?? options.length > 8;
  const list = useMemo(() => options.filter((o) => !q || o.label.toLowerCase().includes(q.toLowerCase())), [options, q]);
  useEffect(() => {
    if (open) {
      setQ("");
      setHi(Math.max(0, options.findIndex((o) => o.value === value)));
    }
  }, [open, options, value]);

  const pick = (o?: Option) => {
    if (!o || o.disabled) return;
    onChange(o.value);
    setOpen(false);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (!open && (e.key === "Enter" || e.key === " " || e.key === "ArrowDown")) {
      e.preventDefault();
      return setOpen(true);
    }
    if (!open) return;
    if (e.key === "ArrowDown") (e.preventDefault(), setHi((h) => Math.min(list.length - 1, h + 1)));
    if (e.key === "ArrowUp") (e.preventDefault(), setHi((h) => Math.max(0, h - 1)));
    if (e.key === "Enter") (e.preventDefault(), pick(list[hi]));
  };

  return (
    <div ref={ref} className={`relative ${className}`} onKeyDown={onKey}>
      {label && <span className="mb-1 block text-xs font-medium text-neutral-500">{label}</span>}
      <button type="button" className={trigger} onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open} aria-label={label ?? placeholder}>
        <span className={`min-w-0 flex-1 truncate ${current ? "" : "text-neutral-400"}`}>{current?.label ?? placeholder}</span>
        <ChevronDown size={15} className={`shrink-0 text-neutral-400 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className={`${pop} left-0 right-0 min-w-[200px]`}>
          {showSearch && (
            <div className="flex items-center gap-2 border-b border-neutral-100 px-3 py-2 dark:border-white/10">
              <Search size={14} className="text-neutral-400" />
              <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setHi(0); }} placeholder="Search..." className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
            </div>
          )}
          <ul role="listbox" className="max-h-64 overflow-y-auto p-1.5">
            {list.length === 0 && <li className="px-3 py-2 text-sm text-neutral-400">No matches</li>}
            {list.map((o, i) => (
              <li key={o.value || "_"} role="option" aria-selected={o.value === value} aria-disabled={o.disabled}>
                <button
                  type="button"
                  disabled={o.disabled}
                  onMouseEnter={() => setHi(i)}
                  onClick={() => pick(o)}
                  className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm disabled:opacity-40 ${i === hi ? "bg-neutral-100 dark:bg-white/10" : ""}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{o.label}</span>
                    {o.hint && <span className="block truncate text-[11px] text-neutral-400">{o.hint}</span>}
                  </span>
                  {o.value === value && <Check size={14} />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10))) : null);

export function DatePicker({
  value,
  onChange,
  label,
  placeholder = "Pick a date",
  min,
  max,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
  placeholder?: string;
  min?: string;
  max?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  const sel = parse(value);
  const [view, setView] = useState(() => sel ?? new Date());
  const [yearMode, setYearMode] = useState(false);
  useEffect(() => {
    if (open) {
      setView(parse(value) ?? new Date());
      setYearMode(false);
    }
  }, [open, value]);

  const y = view.getFullYear();
  const m = view.getMonth();
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => new Date(y, m, i + 1))];
  const today = iso(new Date());
  const out = (d: Date) => (min && iso(d) < min) || (max && iso(d) > max);

  return (
    <div ref={ref} className={`relative ${className}`}>
      {label && <span className="mb-1 block text-xs font-medium text-neutral-500">{label}</span>}
      <button type="button" className={trigger} onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-label={label ?? placeholder}>
        <Calendar size={15} className="shrink-0 text-neutral-400" />
        <span className={`min-w-0 flex-1 truncate ${sel ? "" : "text-neutral-400"}`}>
          {sel ? sel.toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : placeholder}
        </span>
        {sel && (
          <span role="button" tabIndex={0} aria-label="Clear date" onClick={(e) => { e.stopPropagation(); onChange(""); }} className="rounded-full p-0.5 text-neutral-400 hover:bg-neutral-100">
            <X size={13} />
          </span>
        )}
      </button>
      {open && (
        <div className={`${pop} left-0 w-[300px] p-4`} role="dialog" aria-label="Choose date">
          <div className="mb-3 flex items-center justify-between">
            <button type="button" onClick={() => setYearMode((v) => !v)} className="rounded-lg px-2 py-1 text-sm font-semibold hover:bg-neutral-100 dark:hover:bg-white/10">
              {MONTHS[m]} {y} <ChevronDown size={13} className="inline" />
            </button>
            <div className="flex gap-1">
              <button type="button" aria-label="Previous month" onClick={() => setView(new Date(y, m - 1, 1))} className="grid h-8 w-8 place-items-center rounded-full hover:bg-neutral-100 dark:hover:bg-white/10"><ChevronLeft size={16} /></button>
              <button type="button" aria-label="Next month" onClick={() => setView(new Date(y, m + 1, 1))} className="grid h-8 w-8 place-items-center rounded-full hover:bg-neutral-100 dark:hover:bg-white/10"><ChevronRight size={16} /></button>
            </div>
          </div>
          {yearMode ? (
            <div className="grid max-h-56 grid-cols-4 gap-1 overflow-y-auto">
              {Array.from({ length: 21 }, (_, i) => y - 10 + i).map((yy) => (
                <button type="button" key={yy} onClick={() => { setView(new Date(yy, m, 1)); setYearMode(false); }} className={`rounded-xl py-2 text-sm ${yy === y ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900" : "hover:bg-neutral-100 dark:hover:bg-white/10"}`}>{yy}</button>
              ))}
            </div>
          ) : (
            <>
              <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-medium text-neutral-400">{["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <span key={i}>{d}</span>)}</div>
              <div className="grid grid-cols-7 gap-0.5">
                {cells.map((d, i) =>
                  d ? (
                    <button
                      type="button"
                      key={i}
                      disabled={!!out(d)}
                      onClick={() => { onChange(iso(d)); setOpen(false); }}
                      className={`h-9 rounded-full text-sm transition disabled:opacity-25 ${
                        value === iso(d) ? "bg-neutral-900 font-semibold text-white dark:bg-white dark:text-neutral-900" : iso(d) === today ? "font-semibold ring-1 ring-neutral-300" : "hover:bg-neutral-100 dark:hover:bg-white/10"
                      }`}
                    >
                      {d.getDate()}
                    </button>
                  ) : (
                    <span key={i} />
                  ),
                )}
              </div>
            </>
          )}
          <div className="mt-3 flex justify-between border-t border-neutral-100 pt-3 text-xs dark:border-white/10">
            <button type="button" onClick={() => { onChange(""); setOpen(false); }} className="text-neutral-500 hover:text-neutral-900">Clear</button>
            <button type="button" disabled={!!out(new Date())} onClick={() => { onChange(today); setOpen(false); }} className="font-semibold disabled:opacity-30">Today</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function MonthPicker({ value, onChange, label, className = "" }: { value: string; onChange: (v: string) => void; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  const [y, setY] = useState(() => Number(value?.slice(0, 4)) || new Date().getFullYear());
  const selY = Number(value?.slice(0, 4));
  const selM = Number(value?.slice(5, 7)) - 1;
  return (
    <div ref={ref} className={`relative ${className}`}>
      {label && <span className="mb-1 block text-xs font-medium text-neutral-500">{label}</span>}
      <button type="button" className={trigger} onClick={() => setOpen((o) => !o)} aria-label={label ?? "Pick a month"}>
        <Calendar size={15} className="shrink-0 text-neutral-400" />
        <span className="flex-1">{value ? `${MONTHS[selM]} ${selY}` : "Pick a month"}</span>
        <ChevronDown size={15} className="text-neutral-400" />
      </button>
      {open && (
        <div className={`${pop} left-0 w-[260px] p-4`}>
          <div className="mb-3 flex items-center justify-between">
            <button type="button" aria-label="Previous year" onClick={() => setY(y - 1)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-neutral-100 dark:hover:bg-white/10"><ChevronLeft size={16} /></button>
            <span className="text-sm font-semibold">{y}</span>
            <button type="button" aria-label="Next year" onClick={() => setY(y + 1)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-neutral-100 dark:hover:bg-white/10"><ChevronRight size={16} /></button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {MONTHS.map((mm, i) => (
              <button type="button" key={mm} onClick={() => { onChange(`${y}-${pad(i + 1)}`); setOpen(false); }} className={`rounded-xl py-2 text-sm ${y === selY && i === selM ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900" : "hover:bg-neutral-100 dark:hover:bg-white/10"}`}>
                {mm.slice(0, 3)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
