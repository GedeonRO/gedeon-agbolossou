import type { Dictionary } from "@/content/dictionary";
import { site } from "@/content/site";
import type { Locale } from "@/lib/i18n";
import { Download } from "./icons";
import { Reveal } from "./motion";
import { SectionHeading } from "./section-heading";

export function About({ lang, t }: { lang: Locale; t: Dictionary["about"] }) {
  const other: Locale = lang === "fr" ? "en" : "fr";

  return (
    <section id="about" aria-labelledby="about-title" className="relative py-28 sm:py-36">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading id="about-title" index="02" eyebrow={t.eyebrow} title={t.title} />

        <div className="mt-16 grid gap-16 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
          <Reveal>
            <div className="space-y-5 text-lg leading-relaxed text-fg/85">
              {t.bio.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>

            <dl className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
              {t.facts.map((fact) => (
                <div key={fact.label} className="bg-ink-2 p-5">
                  <dt className="font-mono text-[11px] tracking-[0.15em] text-dim uppercase">{fact.label}</dt>
                  <dd className="mt-2 text-fg">{fact.value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <a
                href={site.cv[lang]}
                download
                data-track="cv_download"
                data-track-lang={lang}
                data-track-place="about"
                className="group inline-flex items-center gap-2 rounded-full bg-acid px-5 py-3 font-medium text-ink transition-transform hover:scale-[1.03] active:scale-[0.98]"
              >
                <Download className="size-4 transition-transform duration-300 group-hover:translate-y-0.5" />
                {t.cv}
              </a>
              <a
                href={site.cv[other]}
                download
                hrefLang={other}
                data-track="cv_download"
                data-track-lang={other}
                data-track-place="about"
                className="text-sm text-muted underline-offset-4 transition-colors hover:text-fg hover:underline"
              >
                {t.cvOther}
              </a>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <h3 className="font-mono text-xs tracking-[0.2em] text-dim uppercase">{t.timelineTitle}</h3>
            <ol className="mt-8 border-l border-line">
              {t.timeline.map((item, i) => (
                <li key={`${item.period}-${item.place}`} className="relative pb-9 pl-8 last:pb-0">
                  <span
                    aria-hidden="true"
                    className={`absolute top-1.5 -left-[5px] size-[9px] rounded-full border ${
                      i === 0 ? "border-acid bg-acid" : "border-line-strong bg-ink"
                    }`}
                  />
                  <p className="font-mono text-xs tracking-[0.12em] text-dim uppercase">{item.period}</p>
                  <h4 className="mt-2 font-display text-xl font-semibold tracking-tight">{item.title}</h4>
                  <p className="mt-0.5 text-sm text-acid">{item.place}</p>
                  <p className="mt-2 leading-relaxed text-muted">{item.body}</p>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
