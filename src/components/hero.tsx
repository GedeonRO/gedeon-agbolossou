"use client";

import Link from "next/link";
import { Fragment } from "react";
import { motion, useMotionTemplate, useMotionValue, useSpring } from "motion/react";
import type { Dictionary } from "@/content/dictionary";
import { site } from "@/content/site";
import type { Locale } from "@/lib/i18n";
import { ArrowDown, ArrowUpRight } from "./icons";
import { Terminal } from "./terminal";

type HeroProps = { lang: Locale; t: Dictionary["hero"]; role: string; terminal: Dictionary["terminal"] };

const ease = [0.16, 1, 0.3, 1] as const;

const floatingTags = [
  { label: "React Native", className: "-top-5 left-6", delay: "0s" },
  { label: "Next.js", className: "top-1/3 -right-6", delay: "1.2s" },
  { label: "AdonisJS", className: "-bottom-5 left-1/4", delay: "2.4s" },
];

export function Hero({ lang, t, role, terminal }: HeroProps) {
  // A soft light that trails the pointer across the hero.
  const pointerX = useMotionValue(-1000);
  const pointerY = useMotionValue(-1000);
  const x = useSpring(pointerX, { stiffness: 120, damping: 20 });
  const y = useSpring(pointerY, { stiffness: 120, damping: 20 });
  const glow = useMotionTemplate`radial-gradient(520px circle at ${x}px ${y}px, rgb(139 123 255 / 0.14), transparent 70%)`;

  const words = t.titleBefore.split(" ");

  return (
    <section
      className="relative isolate flex min-h-[100svh] items-center overflow-hidden pt-28 pb-20"
      onPointerMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        pointerX.set(event.clientX - rect.left);
        pointerY.set(event.clientY - rect.top);
      }}
    >
      {/* Background: grid, drifting aurora and the pointer light. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div className="grid-lines absolute inset-0" />
        <div className="absolute -top-1/4 left-[-10%] size-[60vmax] animate-aurora rounded-full bg-[radial-gradient(circle,rgb(139_123_255/0.35),transparent_60%)] blur-3xl" />
        <div className="absolute top-[10%] right-[-15%] size-[50vmax] animate-aurora rounded-full bg-[radial-gradient(circle,rgb(77_226_240/0.22),transparent_60%)] blur-3xl [animation-delay:-6s]" />
        <div className="absolute bottom-[-30%] left-[30%] size-[45vmax] animate-aurora rounded-full bg-[radial-gradient(circle,rgb(212_255_79/0.12),transparent_60%)] blur-3xl [animation-delay:-12s]" />
        <motion.div className="absolute inset-0" style={{ background: glow }} />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-ink" />
      </div>

      <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-[1.35fr_1fr] lg:gap-10">
        <div>
          {site.available ? (
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease }}
              className="mb-8 inline-flex items-center gap-2.5 rounded-full border border-line bg-white/[0.03] px-3.5 py-1.5 text-sm text-muted backdrop-blur"
            >
              <span className="relative flex size-2">
                <span className="absolute inset-0 animate-pulse-ring rounded-full bg-acid" />
                <span className="relative size-2 rounded-full bg-acid" />
              </span>
              {t.status}
            </motion.p>
          ) : null}

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.15 }}
            className="mb-5 font-mono text-xs tracking-[0.18em] text-dim uppercase"
          >
            {site.name} <span className="text-acid">/</span> {role}
          </motion.p>

          <h1 className="font-display text-[clamp(2.9rem,8vw,6.4rem)] leading-[0.92] font-semibold tracking-[-0.045em] text-balance">
            {words.map((word, i) => (
              <Fragment key={`${word}-${i}`}>
                <span className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                  <motion.span
                    className="inline-block"
                    initial={{ y: "110%" }}
                    animate={{ y: 0 }}
                    transition={{ duration: 1, delay: 0.2 + i * 0.07, ease }}
                  >
                    {word}
                  </motion.span>
                </span>{" "}
              </Fragment>
            ))}
            <span className="inline-block overflow-hidden pb-[0.12em] align-bottom">
              <motion.span
                className="text-gradient inline-block pr-[0.08em] font-serif font-normal tracking-[-0.02em] italic"
                initial={{ y: "110%", rotate: 4 }}
                animate={{ y: 0, rotate: 0 }}
                transition={{ duration: 1.1, delay: 0.2 + words.length * 0.07, ease }}
              >
                {t.titleAccent}
              </motion.span>
            </span>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.8, ease }}
            className="mt-8 max-w-xl text-lg leading-relaxed text-muted sm:text-xl"
          >
            {t.intro}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.95, ease }}
            className="mt-10 flex flex-wrap gap-3"
          >
            <Link
              href={`/${lang}#work`}
              className="group inline-flex items-center gap-2 rounded-full bg-fg px-6 py-3.5 font-medium text-ink transition-transform hover:scale-[1.03] active:scale-[0.98]"
            >
              {t.primary}
              <ArrowDown className="size-4 transition-transform duration-300 group-hover:translate-y-0.5" />
            </Link>
            <Link
              href={`/${lang}#contact`}
              className="group inline-flex items-center gap-2 rounded-full border border-line-strong px-6 py-3.5 font-medium transition-colors hover:border-fg/40 hover:bg-white/5"
            >
              {t.secondary}
              <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
            </Link>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40, rotate: 2 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ duration: 1.2, delay: 0.5, ease }}
          className="relative mx-auto w-full max-w-md lg:max-w-none"
        >
          <div aria-hidden="true" className="absolute -inset-8 -z-10 rounded-[2rem] bg-[conic-gradient(from_90deg,rgb(139_123_255/0.25),rgb(77_226_240/0.18),rgb(212_255_79/0.12),rgb(139_123_255/0.25))] blur-3xl" />
          <Terminal t={terminal} />
          {floatingTags.map((tag) => (
            <span
              key={tag.label}
              aria-hidden="true"
              style={{ animationDelay: tag.delay }}
              className={`absolute hidden animate-float rounded-full border border-line-strong bg-surface/90 px-3 py-1.5 font-mono text-xs text-fg shadow-lg backdrop-blur sm:block ${tag.className}`}
            >
              <span className="mr-1.5 text-acid">✦</span>
              {tag.label}
            </span>
          ))}
        </motion.div>
      </div>

      <motion.a
        href="#work"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6, duration: 1 }}
        className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-3 font-mono text-[11px] tracking-[0.25em] text-dim uppercase md:flex"
      >
        {t.scroll}
        <span className="relative h-10 w-px overflow-hidden bg-line-strong">
          <motion.span
            className="absolute inset-x-0 top-0 h-1/2 bg-acid"
            animate={{ y: ["-100%", "200%"] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          />
        </span>
      </motion.a>
    </section>
  );
}
