"use client";

import React, { useRef } from "react";
import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import Link from "@/i18n/link";
import { T } from "@/i18n/provider";
import { StartLabel } from "@/components/atoms/StartLabel";
import { PRIMARY_COLOR } from "@/constants/colors";

const ease = [0.22, 1, 0.36, 1] as const;
const IMAGE_SRC = "https://images.unsplash.com/photo-1769072610024-5b8a50f05c73?w=2400&q=80";

/**
 * Framed, photo-led hero: a rounded photo panel with a giant brand word across the top,
 * a short headline on the left, a pitch and button on the right, and a thin rule with captions at the bottom.
 */
export default function Hero() {
  const still = !!useReducedMotion();
  const ref = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const photoY = useTransform(scrollYProgress, [0, 1], ["0%", "12%"]);
  const wordY = useTransform(scrollYProgress, [0, 1], [0, 90]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -50]);

  const reveal = (delay: number) =>
    still
      ? {}
      : {
          initial: { opacity: 0, y: 18, filter: "blur(6px)" },
          animate: { opacity: 1, y: 0, filter: "blur(0px)" },
          transition: { duration: 0.9, ease, delay },
        };

  return (
    <section ref={ref} className="w-full bg-black px-3 pb-3 pt-20 sm:px-4 sm:pt-24">
      <div className="relative isolate h-[calc(100svh-6rem)] min-h-[620px] w-full overflow-hidden rounded-[28px] text-white sm:rounded-[36px]">
        {/* photo */}
        <motion.div
          className="absolute inset-0 -z-10"
          style={still ? undefined : { y: photoY }}
          initial={still ? false : { scale: 1.12, opacity: 0 }}
          animate={{ scale: 1.04, opacity: 1 }}
          transition={{ duration: 1.8, ease }}
        >
          <Image
            src={IMAGE_SRC}
            alt="A surgeon in blue scrubs standing in an operating theatre"
            fill
            priority
            sizes="100vw"
            className="object-cover"
            style={{ objectPosition: "center 25%" }}
          />
          <div className="absolute inset-0 bg-black/55" />
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/80 to-transparent" />
        </motion.div>

        {/* giant brand word */}
        <motion.div style={still ? undefined : { y: wordY }} className="pointer-events-none absolute inset-x-0 top-2 select-none overflow-hidden sm:top-4">
          <motion.p
            aria-hidden
            initial={still ? false : { y: "60%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            transition={{ duration: 1.3, ease, delay: 0.15 }}
            className="whitespace-nowrap text-center text-[19vw] font-semibold leading-[0.9] tracking-[-0.06em] text-white/90 mix-blend-overlay"
          >
            Medicules
          </motion.p>
        </motion.div>

        <motion.div style={still ? undefined : { y: textY }} className="absolute inset-x-0 bottom-0 px-6 pb-6 sm:px-10 sm:pb-8">
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            {/* left: label + headline */}
            <div>
              <motion.p {...reveal(0.45)} className="flex items-center gap-2 text-xs text-white/85">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: PRIMARY_COLOR }} />
                <T>Your hospital, connected</T>
              </motion.p>
              <h1 className="mt-3 text-[2.4rem] font-semibold leading-[1] tracking-[-0.03em] sm:text-5xl lg:text-[3.6rem]">
                {[<T key="a">The EMR that</T>, <T key="b">fits your hospital</T>].map((line, n) => (
                  <span key={n} className="block overflow-hidden pb-[0.06em]">
                    <motion.span
                      className="block"
                      initial={still ? false : { y: "105%" }}
                      animate={{ y: "0%" }}
                      transition={{ duration: 1, ease, delay: 0.55 + n * 0.12 }}
                    >
                      {line}
                    </motion.span>
                  </span>
                ))}
              </h1>
            </div>

            {/* right: pitch + button */}
            <motion.div {...reveal(0.8)} className="max-w-[300px] md:text-right">
              <p className="text-sm leading-relaxed text-white/85">
                <T>Records, billing, lab and pharmacy in one place. Set up in a day, used on any device, built for Nigerian clinics.</T>
              </p>
              <Link
                href="/get-started"
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-900 transition hover:scale-[1.03] active:scale-[0.98]"
              >
                <StartLabel />
                <span aria-hidden>→</span>
              </Link>
            </motion.div>
          </div>

          {/* thin rule + captions */}
          <motion.div {...reveal(1)} className="mt-8 border-t border-white/25 pt-4">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-white/70">
              <span><T>Electronic medical records</T></span>
              <span><T>Made in Nigeria</T></span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
