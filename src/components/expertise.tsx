import type { ComponentType, SVGProps } from "react";
import type { Dictionary } from "@/content/dictionary";
import { Monitor, Server, Smartphone, Sparkles, Wallet } from "./icons";
import { Reveal } from "./motion";
import { SectionHeading } from "./section-heading";
import { Spotlight } from "./spotlight";

const icons: ComponentType<SVGProps<SVGSVGElement>>[] = [Monitor, Smartphone, Server, Wallet, Sparkles];
const glows = ["#4de2f0", "#8b7bff", "#d4ff4f", "#ffb547", "#ff5f9e"];

export function Expertise({ t }: { t: Dictionary["expertise"] }) {
  return (
    <section id="expertise" aria-labelledby="expertise-title" className="relative py-28 sm:py-36">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading id="expertise-title" index="02" eyebrow={t.eyebrow} title={t.title} intro={t.intro} />

        <ul className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {t.items.map((item, i) => {
            const Icon = icons[i];
            // Three cards on the first row, two wider ones on the second.
            const span = i < 3 ? "lg:col-span-2" : "lg:col-span-3";
            return (
              <li key={item.title} className={`${span} ${i === 4 ? "sm:col-span-2" : ""}`}>
                <Reveal delay={i * 0.06} className="h-full">
                  <Spotlight glow={glows[i]} className="group h-full rounded-3xl border border-line bg-surface/60 p-7 transition-colors hover:bg-surface">
                    <div
                      className="grid size-12 place-items-center rounded-2xl border border-line text-2xl transition-transform duration-500 ease-out-expo group-hover:scale-110 group-hover:-rotate-6"
                      style={{ color: glows[i], background: `${glows[i]}14` }}
                    >
                      {Icon ? <Icon /> : null}
                    </div>
                    <h3 className="mt-8 font-display text-2xl font-semibold tracking-tight">{item.title}</h3>
                    <p className="mt-3 leading-relaxed text-muted">{item.body}</p>
                  </Spotlight>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
