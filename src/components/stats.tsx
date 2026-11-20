"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/content/dictionary";
import type { Locale } from "@/lib/i18n";
import { Reveal } from "./motion";

export function Stats({ lang, stats }: { lang: Locale; stats: Dictionary["stats"] }) {
  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6">
      <dl className="grid grid-cols-2 border-line md:grid-cols-4">
        {stats.map((stat, i) => (
          <Reveal
            key={stat.label}
            delay={i * 0.08}
            className={`flex flex-col-reverse gap-2 border-line px-1 py-10 sm:px-6 ${i % 2 ? "border-l pl-5" : ""} ${
              i > 1 ? "border-t md:border-t-0" : ""
            } ${i === 2 ? "md:border-l md:pl-6" : ""}`}
          >
            <dt className="text-sm leading-snug text-muted">{stat.label}</dt>
            <dd className="font-display text-[clamp(2.5rem,5vw,3.75rem)] leading-none font-semibold tracking-[-0.04em]">
              <CountUp value={stat.value} lang={lang} />
            </dd>
          </Reveal>
        ))}
      </dl>
    </section>
  );
}

// Counts the leading number up from zero once visible ("2 700+" -> 0…2700 then "+").
function CountUp({ value, lang }: { value: string; lang: Locale }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduce = useReducedMotion();
  const match = value.match(/^([\d\s,. ]+)(.*)$/);
  const target = match ? Number(match[1].replace(/[^\d]/g, "")) : NaN;
  const suffix = match ? match[2] : "";
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!inView || Number.isNaN(target) || reduce) return;
    const controls = animate(0, target, {
      duration: 1.6,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setCurrent(Math.round(latest)),
    });
    return () => controls.stop();
  }, [inView, target, reduce]);

  if (Number.isNaN(target)) return <span>{value}</span>;
  const shown = reduce ? target : current;
  return (
    <span ref={ref} className="tabular-nums">
      {shown.toLocaleString(lang === "fr" ? "fr-FR" : "en-US")}
      <span className="text-acid">{suffix}</span>
    </span>
  );
}
