import type { Dictionary } from "@/content/dictionary";
import { Reveal } from "./motion";
import { SectionHeading } from "./section-heading";

export function Stack({ t }: { t: Dictionary["stack"] }) {
  return (
    <section id="stack" aria-labelledby="stack-title" className="relative py-28 sm:py-36">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading id="stack-title" index="04" eyebrow={t.eyebrow} title={t.title} />

        <dl className="mt-16 border-t border-line">
          {t.groups.map((group, i) => (
            <Reveal
              key={group.label}
              delay={i * 0.05}
              className="group grid gap-4 border-b border-line py-7 transition-colors hover:bg-white/[0.015] md:grid-cols-[220px_1fr] md:items-center"
            >
              <dt className="flex items-center gap-3 font-mono text-xs tracking-[0.15em] text-dim uppercase">
                <span className="text-acid transition-transform duration-500 group-hover:rotate-90">✦</span>
                {group.label}
              </dt>
              <dd className="flex flex-wrap gap-2">
                {group.items.map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-line bg-surface/50 px-4 py-2 text-[15px] transition-all duration-300 hover:-translate-y-0.5 hover:border-acid/60 hover:text-acid"
                  >
                    {item}
                  </span>
                ))}
              </dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  );
}
