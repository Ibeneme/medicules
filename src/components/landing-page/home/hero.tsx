"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type Variants } from "framer-motion";
import { Activity, BedDouble, FlaskConical, HeartPulse, Pill, Sparkles, Lock } from "lucide-react";
import Link from "@/i18n/link";
import { T } from "@/i18n/provider";
import { StartLabel } from "@/components/atoms/StartLabel";
import { PRIMARY_COLOR } from "@/constants/colors";

const ease = [0.22, 1, 0.36, 1] as const;

const rise: Variants = {
  hidden: { y: "105%", opacity: 0, rotateX: -35, filter: "blur(12px)" },
  show: (i: number) => ({
    y: "0%",
    opacity: 1,
    rotateX: 0,
    filter: "blur(0px)",
    transition: { type: "spring", stiffness: 70, damping: 16, mass: 0.9, delay: 0.2 + i * 0.16 },
  }),
};
const fade: Variants = {
  hidden: { y: 18, opacity: 0, filter: "blur(6px)" },
  show: (i: number) => ({ y: 0, opacity: 1, filter: "blur(0px)", transition: { duration: 0.8, ease, delay: 0.55 + i * 0.1 } }),
};

/** Leans toward the mouse a little, then springs back. */
function Magnetic({ children, still, strength = 0.25 }: { children: React.ReactNode; still: boolean; strength?: number }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 200, damping: 15 });
  const sy = useSpring(y, { stiffness: 200, damping: 15 });
  return (
    <motion.div
      style={{ x: sx, y: sy }}
      onPointerMove={(e) => {
        if (still || e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - r.left - r.width / 2) * strength);
        y.set((e.clientY - r.top - r.height / 2) * strength);
      }}
      onPointerLeave={() => { x.set(0); y.set(0); }}
    >
      {children}
    </motion.div>
  );
}

/** Gentle idle bobbing, each card on its own rhythm. */
function Float({ children, still, amp = 8, dur = 6, delay = 0 }: { children: React.ReactNode; still: boolean; amp?: number; dur?: number; delay?: number }) {
  return (
    <motion.div animate={still ? undefined : { y: [0, -amp, 0] }} transition={{ duration: dur, repeat: Infinity, ease: "easeInOut", delay }}>
      {children}
    </motion.div>
  );
}

/** Light pulses running along the background grid lines. */
function Beams({ still }: { still: boolean }) {
  if (still) return null;
  const cols = [12, 28, 72, 88];
  const rows = [22, 64];
  return (
    <div className="absolute inset-0 overflow-hidden">
      {cols.map((c, i) => (
        <motion.span
          key={`c${c}`}
          className="absolute top-0 h-32 w-px"
          style={{ left: `${c}%`, background: `linear-gradient(to bottom, transparent, ${PRIMARY_COLOR}, transparent)` }}
          initial={{ y: "-20vh", opacity: 0 }}
          animate={{ y: ["-20vh", "110vh"], opacity: [0, 1, 0] }}
          transition={{ duration: 5 + i, repeat: Infinity, delay: i * 1.7, ease: "linear", repeatDelay: 2 }}
        />
      ))}
      {rows.map((r, i) => (
        <motion.span
          key={`r${r}`}
          className="absolute left-0 h-px w-40"
          style={{ top: `${r}%`, background: `linear-gradient(to right, transparent, #7dd3fc, transparent)` }}
          initial={{ x: "-20vw", opacity: 0 }}
          animate={{ x: ["-20vw", "110vw"], opacity: [0, 1, 0] }}
          transition={{ duration: 7 + i * 2, repeat: Infinity, delay: 1 + i * 3, ease: "linear", repeatDelay: 3 }}
        />
      ))}
    </div>
  );
}

/* ── product preview cards ───────────────────────────────── */
const glass = "rounded-[28px] border border-white/10 bg-white/[0.04] backdrop-blur-xl";

const NOTE =
  "38-year-old with 3 days of fever, headache and body aches. Temp 38.6°C. Malaria RDT positive. Plan: Coartem 80/480mg twice daily for 3 days, fluids, review in 72 hours.";

/** Middle card: a consultation with vitals and an AI note writing itself. */
function ConsultCard({ still }: { still: boolean }) {
  const [n, setN] = useState(still ? NOTE.length : 0);
  useEffect(() => {
    if (still) return;
    const t = setInterval(() => setN((x) => (x >= NOTE.length + 40 ? 0 : x + 1)), 45);
    return () => clearInterval(t);
  }, [still]);
  const shown = NOTE.slice(0, Math.min(n, NOTE.length));
  const done = n >= NOTE.length;

  return (
    <div className="relative w-full max-w-[440px]">
      <div className="absolute -inset-6 rounded-[40px] opacity-60 blur-3xl" style={{ background: `radial-gradient(60% 60% at 50% 40%, ${PRIMARY_COLOR}55, transparent 70%)` }} />
      {/* travelling glow border */}
      <div className="absolute -inset-px overflow-hidden rounded-[29px]">
        <motion.div
          className="absolute left-1/2 top-1/2 h-[200%] w-[200%] -translate-x-1/2 -translate-y-1/2"
          style={{ background: `conic-gradient(from 0deg, transparent 0deg, ${PRIMARY_COLOR} 50deg, #7dd3fc 90deg, transparent 140deg, transparent 360deg)` }}
          animate={still ? undefined : { rotate: 360 }}
          transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
        />
      </div>
      <div className="relative overflow-hidden rounded-[28px] bg-[#0a0d0c] p-5 shadow-2xl">
        {!still && (
          <motion.div
            className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/[0.07] to-transparent"
            animate={{ x: ["0%", "400%"] }}
            transition={{ duration: 5, repeat: Infinity, repeatDelay: 3, ease: "easeInOut" }}
          />
        )}
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl text-sm font-semibold" style={{ background: `${PRIMARY_COLOR}26`, color: PRIMARY_COLOR }}>CO</span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-white">Chinedu Okafor</p>
            <p className="text-xs text-white/50">MRN-0418 · Male, 38 · Consultation</p>
          </div>
          <span className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-white/60">Room 2</span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { k: "Temp", v: "38.6", u: "°C", icon: Activity },
            { k: "Pulse", v: "96", u: "bpm", icon: HeartPulse },
            { k: "BP", v: "124/80", u: "", icon: Activity },
          ].map((m) => (
            <div key={m.k} className="rounded-2xl bg-white/[0.04] p-3">
              <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-white/40"><m.icon size={11} /> {m.k}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-white">{m.v}<span className="ml-0.5 text-xs font-normal text-white/40">{m.u}</span></p>
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-2xl border border-white/5 bg-black/30 p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider" style={{ color: PRIMARY_COLOR }}>
            <Sparkles size={12} /> {done ? "AI note ready" : "AI drafting note…"}
          </p>
          <p className="mt-2 min-h-[84px] text-sm leading-relaxed text-white/80">
            {shown}
            {!done && !still && <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse" style={{ background: PRIMARY_COLOR }} />}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs text-white/50"><FlaskConical size={13} /> Malaria RDT · positive</span>
          <motion.span
            animate={done && !still ? { scale: [1, 1.06, 1] } : undefined}
            transition={{ duration: 0.6 }}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-white"
            style={{ background: done ? PRIMARY_COLOR : "rgba(255,255,255,.08)" }}
          >
            <Pill size={13} /> {done ? "Sent to pharmacy" : "Prescribe"}
          </motion.span>
        </div>
      </div>
    </div>
  );
}

const QUEUE_STATES = [
  { label: "Waiting", tone: "#a3a3a3" },
  { label: "Vitals", tone: "#38bdf8" },
  { label: "With doctor", tone: PRIMARY_COLOR },
  { label: "At lab", tone: "#f59e0b" },
  { label: "Done", tone: "#22c55e" },
];
const QUEUE = [
  { name: "Amaka E.", start: 2 },
  { name: "Tunde B.", start: 1 },
  { name: "Halima S.", start: 3 },
  { name: "Emeka U.", start: 0 },
];

/** Left card: today's queue, everyone moving along. */
function QueueCard({ still }: { still: boolean }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (still) return;
    const t = setInterval(() => setTick((x) => x + 1), 2200);
    return () => clearInterval(t);
  }, [still]);
  return (
    <div className={`p-5 ${glass}`}>
      <p className="flex items-center justify-between text-xs uppercase tracking-wider text-white/40">
        Today&apos;s queue <BedDouble size={13} />
      </p>
      <ul className="mt-3 space-y-2">
        {QUEUE.map((q, i) => {
          const st = QUEUE_STATES[(q.start + (i === tick % QUEUE.length ? 1 : 0) + Math.floor(tick / QUEUE.length)) % QUEUE_STATES.length];
          return (
            <li key={q.name} className="flex items-center justify-between rounded-2xl bg-white/[0.03] px-3 py-2.5">
              <span className="text-sm text-white/80">{q.name}</span>
              <motion.span
                key={st.label}
                initial={still ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease }}
                className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                style={{ background: `${st.tone}22`, color: st.tone }}
              >
                {st.label}
              </motion.span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const JOURNEY = [
  { label: "Checked in", icon: BedDouble },
  { label: "Seen by doctor", icon: HeartPulse },
  { label: "Lab result", icon: FlaskConical },
  { label: "Medicine dispensed", icon: Pill },
  { label: "Bill paid", icon: Lock },
];

/** Right card: one patient's visit, step by step. */
function JourneyCard({ still }: { still: boolean }) {
  const [step, setStep] = useState(still ? JOURNEY.length : 0);
  useEffect(() => {
    if (still) return;
    const t = setInterval(() => setStep((x) => (x >= JOURNEY.length + 1 ? 0 : x + 1)), 1300);
    return () => clearInterval(t);
  }, [still]);
  return (
    <div className={`p-5 ${glass}`}>
      <p className="text-xs uppercase tracking-wider text-white/40">Patient journey</p>
      <ol className="relative mt-4 space-y-3.5">
        <span className="absolute bottom-2 left-[13px] top-2 w-px bg-white/10" />
        {JOURNEY.map((j, i) => {
          const on = i < step;
          return (
            <li key={j.label} className="relative flex items-center gap-3">
              <motion.span
                animate={{ background: on ? PRIMARY_COLOR : "rgba(255,255,255,.06)", color: on ? "#fff" : "rgba(255,255,255,.4)" }}
                transition={{ duration: 0.4 }}
                className="relative grid h-[27px] w-[27px] place-items-center rounded-full"
              >
                <j.icon size={13} />
              </motion.span>
              <span className={`text-sm transition-colors duration-500 ${on ? "text-white" : "text-white/40"}`}>{j.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ── hero ───────────────────────────────────────────────────── */
export default function Hero() {
  const still = !!useReducedMotion();
  const ref = useRef<HTMLElement>(null);

  // mouse spotlight + gentle parallax on the card
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.4);
  const sx = useSpring(mx, { stiffness: 60, damping: 20 });
  const sy = useSpring(my, { stiffness: 60, damping: 20 });
  const spot = useTransform([sx, sy], ([x, y]) => `radial-gradient(600px circle at ${(x as number) * 100}% ${(y as number) * 100}%, ${PRIMARY_COLOR}26, transparent 60%)`);
  const rotX = useTransform(sy, [0, 1], [6, -6]);
  // scrolling: the message drifts up and fades, the product rises and grows
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const textY = useTransform(scrollYProgress, [0, 1], [0, -120]);
  const textO = useTransform(scrollYProgress, [0, 0.6], [1, 0]);
  const previewY = useTransform(scrollYProgress, [0, 1], [0, -60]);
  const previewS = useTransform(scrollYProgress, [0, 0.5], [1, 1.06]);
  const glowY = useTransform(scrollYProgress, [0, 1], [0, 200]);
  const rotY = useTransform(sx, [0, 1], [-8, 8]);

  const onMove = (e: React.PointerEvent) => {
    if (still || e.pointerType !== "mouse") return;
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    mx.set((e.clientX - r.left) / r.width);
    my.set((e.clientY - r.top) / r.height);
  };

  const lines = [
    <T key="a">The modern EMR</T>,
    <>
      <span className="bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(90deg, ${PRIMARY_COLOR}, #a7f3d0, ${PRIMARY_COLOR})`, backgroundSize: "200% 100%", animation: still ? undefined : "hero-shine 6s linear infinite" }}>
        <T>for your hospital</T>
      </span>
      <span style={{ color: PRIMARY_COLOR }}>.</span>
    </>,
  ];

  const side = (delay: number, from: number) => ({
    initial: still ? false : { opacity: 0, y: 30, x: from },
    animate: { opacity: 1, y: 0, x: 0 },
    transition: { type: "spring" as const, stiffness: 60, damping: 16, delay },
  });

  return (
    <section ref={ref} onPointerMove={onMove} className="relative isolate w-full overflow-hidden bg-black pb-24 pt-36 text-white">
      <style>{`
        @keyframes hero-shine { to { background-position: -200% 0; } }
        @keyframes hero-drift-a { 0%,100% { transform: translate(-10%, -5%) scale(1); } 50% { transform: translate(8%, 6%) scale(1.15); } }
        @keyframes hero-drift-b { 0%,100% { transform: translate(10%, 10%) scale(1.1); } 50% { transform: translate(-6%, -4%) scale(0.95); } }
        @media (prefers-reduced-motion: reduce) { .hero-blob { animation: none !important; } }
      `}</style>

      {/* aurora */}
      <motion.div style={still ? undefined : { y: glowY }} className="pointer-events-none absolute inset-0 -z-10">
        <div className="hero-blob absolute left-[-10%] top-[-20%] h-[70vmax] w-[70vmax] rounded-full opacity-40 blur-[120px]" style={{ background: `radial-gradient(circle, ${PRIMARY_COLOR}, transparent 60%)`, animation: "hero-drift-a 18s ease-in-out infinite" }} />
        <div className="hero-blob absolute bottom-[-30%] right-[-15%] h-[60vmax] w-[60vmax] rounded-full opacity-25 blur-[120px]" style={{ background: "radial-gradient(circle, #0ea5e9, transparent 60%)", animation: "hero-drift-b 22s ease-in-out infinite" }} />
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage: "linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage: "radial-gradient(ellipse 70% 60% at 50% 40%, black, transparent)",
            WebkitMaskImage: "radial-gradient(ellipse 70% 60% at 50% 40%, black, transparent)",
          }}
        />
        <Beams still={still} />
        <motion.div className="absolute inset-0" style={{ background: spot }} />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-black" />
      </motion.div>

      <div className="mx-auto w-full max-w-7xl px-6 md:px-12">
        {/* ── centred message ── */}
        <motion.div style={still ? undefined : { y: textY, opacity: textO }} className="mx-auto flex max-w-4xl flex-col items-center text-center">
          <motion.span
            initial={still ? false : { opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 180, damping: 18 }}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/70 backdrop-blur"
          >
            <T>Made for clinics and hospitals in Nigeria</T>
          </motion.span>

          <h1 style={{ perspective: 800 }} className="mt-6 text-[2.5rem] font-bold leading-[1.04] tracking-tight sm:text-6xl xl:text-[5rem]">
            {lines.map((l, i) => (
              <span key={i} className="block overflow-hidden pb-1">
                <motion.span className="block" variants={rise} initial={still ? "show" : "hidden"} animate="show" custom={i}>{l}</motion.span>
              </span>
            ))}
          </h1>

          <motion.p variants={fade} initial={still ? "show" : "hidden"} animate="show" custom={0} className="mt-6 max-w-2xl text-lg text-white/60 md:text-xl">
            <T>
              Records, billing, lab, pharmacy and wards, connected in one place.
              Your team spends less time chasing paperwork and more time with patients.
            </T>
          </motion.p>

          <motion.div variants={fade} initial={still ? "show" : "hidden"} animate="show" custom={1} className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Magnetic still={still}>
            <Link
              href="/get-started"
              style={{ backgroundColor: PRIMARY_COLOR, boxShadow: `0 10px 40px -10px ${PRIMARY_COLOR}` }}
              className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full py-2 pl-7 pr-2 text-base font-semibold text-white transition-transform duration-300 hover:scale-[1.03] active:scale-[0.98]"
            >
              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              <StartLabel />
              <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-lg text-black transition-transform duration-300 group-hover:rotate-[-45deg]">→</span>
            </Link>
            </Magnetic>
            <Magnetic still={still} strength={0.2}>
            <Link href="/demo" className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3.5 text-base font-medium text-white/90 backdrop-blur transition hover:border-white/30 hover:bg-white/10">
              <T>See it in action</T>
            </Link>
            </Magnetic>
          </motion.div>

          <motion.ul variants={fade} initial={still ? "show" : "hidden"} animate="show" custom={2} className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm text-white/55">
            {[
              <T key="1">Patient data kept private</T>,
              <T key="2">Works on phone, tablet and desktop</T>,
              <T key="3">AI that drafts notes for you</T>,
            ].map((x, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="grid h-5 w-5 place-items-center rounded-full text-xs" style={{ background: `${PRIMARY_COLOR}22`, color: PRIMARY_COLOR }}>✓</span>
                {x}
              </li>
            ))}
          </motion.ul>
        </motion.div>

        {/* ── product preview: queue · consultation · journey ── */}
        <motion.div style={still ? undefined : { y: previewY, scale: previewS }} className="mt-16 grid items-center gap-6 lg:grid-cols-[1fr_auto_1fr]">
          <motion.div {...side(0.8, -30)} className="hidden lg:flex lg:justify-end">
            <div className="w-full max-w-[260px]"><Float still={still} amp={10} dur={7}><QueueCard still={still} /></Float></div>
          </motion.div>

          <motion.div
            initial={still ? false : { opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 1.1, ease, delay: 0.6 }}
            style={still ? undefined : { rotateX: rotX, rotateY: rotY, transformPerspective: 1200 }}
            className="flex justify-center"
          >
            <Float still={still} amp={6} dur={9} delay={0.5}><ConsultCard still={still} /></Float>
          </motion.div>

          <motion.div {...side(0.95, 30)} className="hidden lg:block">
            <div className="w-full max-w-[260px]"><Float still={still} amp={12} dur={8} delay={1.2}><JourneyCard still={still} /></Float></div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
