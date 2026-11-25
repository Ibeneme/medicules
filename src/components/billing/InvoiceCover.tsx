// src/components/dashboard/billing/InvoiceCover.tsx
"use client";

/* -------------------------------------------------------------------------- */
/*  <InvoiceCover />                                                           */
/*  Thin wrapper that reuses the existing animated <Cells /> canvas            */
/*  (src/components/landing-page/home/dna/cells.tsx) as the glowing "cover     */
/*  image" banner at the top of the invoice / printable receipt.               */
/*                                                                              */
/*  - On screen it animates exactly like the landing-page background.         */
/*  - Chrome/Edge/Safari print the canvas's current frame as-is, so nothing    */
/*    special is required for it to show up on a printed/PDF receipt — we     */
/*    just force one extra draw on `beforeprint` so the frame is never blank  */
/*    (e.g. if the tab was backgrounded and the rAF loop had paused).          */
/*  - No shadows, no rounded corners forced here — sizing is fully fluid so    */
/*    it works from a phone-width receipt up to A4/Letter print.              */
/* -------------------------------------------------------------------------- */

import { useEffect, useRef } from "react";
import Cells from "@/components/landing-page/home/dna/cells";

export default function InvoiceCover({
  className = "",
  heightClassName = "h-28 sm:h-36 md:h-44 print:h-32",
}: {
  className?: string;
  /** Tailwind height classes — override if you need a taller/shorter banner. */
  heightClassName?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Nudge a resize/redraw right before the print dialog opens so the
    // canvas definitely has a fresh frame painted (covers the edge case
    // where the tab was hidden and the animation's IntersectionObserver
    // had stopped the rAF loop).
    const onBeforePrint = () => {
      window.dispatchEvent(new Event("resize"));
    };
    window.addEventListener("beforeprint", onBeforePrint);
    return () => window.removeEventListener("beforeprint", onBeforePrint);
  }, []);

  return (
    <div
      ref={wrapRef}
      className={`relative w-full overflow-hidden bg-black ${heightClassName} ${className}`}
    >
      <Cells className="!absolute !inset-0" />
    </div>
  );
}
