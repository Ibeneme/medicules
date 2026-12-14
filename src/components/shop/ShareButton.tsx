"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Mail, Share2, X } from "lucide-react";

/* Share a shop or product anywhere: the phone's own share sheet when available,
   otherwise WhatsApp, Facebook, X, Telegram, LinkedIn, email or copy link. */
export function ShareButton({ url, title, text, accent = "#111111", className = "", label = "Share" }: { url: string; title: string; text?: string; accent?: string; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);

  const msg = text ? `${text} ${url}` : `${title} ${url}`;
  const e = encodeURIComponent;
  const targets = [
    { name: "WhatsApp", href: `https://wa.me/?text=${e(msg)}`, bg: "#25D366" },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`, bg: "#1877F2" },
    { name: "X", href: `https://twitter.com/intent/tweet?text=${e(text || title)}&url=${e(url)}`, bg: "#000000" },
    { name: "Telegram", href: `https://t.me/share/url?url=${e(url)}&text=${e(text || title)}`, bg: "#229ED9" },
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${e(url)}`, bg: "#0A66C2" },
  ];

  async function share() {
    if (typeof navigator !== "undefined" && navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title, text: text || title, url });
        return;
      } catch {
        /* cancelled → fall back to the menu */
      }
    }
    setOpen((o) => !o);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button type="button" onClick={share} className="flex w-full items-center justify-center gap-2 rounded-[22px] bg-white p-4 text-sm hover:bg-neutral-50" aria-haspopup="menu" aria-expanded={open}>
        <Share2 size={16} /> {label}
      </button>
      {open && (
        <div role="menu" className="absolute bottom-full right-0 z-40 mb-2 w-64 rounded-3xl border border-neutral-200 bg-white p-3 text-neutral-900 shadow-[0_16px_40px_rgba(0,0,0,.14)]">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-sm font-semibold">Share</span>
            <button onClick={() => setOpen(false)} aria-label="Close" className="grid h-7 w-7 place-items-center rounded-full hover:bg-neutral-100"><X size={14} /></button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {targets.map((t) => (
              <a key={t.name} role="menuitem" href={t.href} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-1 rounded-2xl p-2 text-[11px] hover:bg-neutral-100">
                <span className="grid h-10 w-10 place-items-center rounded-full text-sm font-bold text-white" style={{ background: t.bg }}>{t.name[0]}</span>
                {t.name}
              </a>
            ))}
            <a role="menuitem" href={`mailto:?subject=${e(title)}&body=${e(msg)}`} className="flex flex-col items-center gap-1 rounded-2xl p-2 text-[11px] hover:bg-neutral-100">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-neutral-200"><Mail size={16} /></span>
              Email
            </a>
          </div>
          <button onClick={copy} className="mt-2 flex w-full items-center gap-2 rounded-2xl bg-neutral-100 px-3 py-2.5 text-left text-xs">
            <span className="min-w-0 flex-1 truncate font-mono">{url}</span>
            <span className="flex shrink-0 items-center gap-1 font-semibold" style={{ color: copied ? "#16a34a" : accent }}>{copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
