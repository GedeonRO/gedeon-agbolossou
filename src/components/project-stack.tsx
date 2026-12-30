"use client";

import Link from "next/link";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/content/dictionary";
import type { Project } from "@/content/projects";
import type { Locale } from "@/lib/i18n";
import { ArrowUpRight } from "./icons";
import { PhoneShot, Screen } from "./media";
import { Spotlight } from "./spotlight";

type ProjectStackProps = { lang: Locale; t: Dictionary["work"]; projects: Project[] };

// On wide screens the cards pin one after another and pile up as you scroll;
// the ones underneath shrink slightly. On phones they simply stack.
export function ProjectStack({ lang, t, projects }: ProjectStackProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const reduce = useReducedMotion();
  const [wide, setWide] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return (
    <div ref={ref} className="space-y-6 md:space-y-0">
      {projects.map((project, index) => (
        <ProjectCard
          key={project.slug}
          project={project}
          index={index}
          count={projects.length}
          lang={lang}
          t={t}
          progress={scrollYProgress}
          stacked={wide && !reduce}
        />
      ))}
    </div>
  );
}

type ProjectCardProps = {
  project: Project;
  index: number;
  count: number;
  lang: Locale;
  t: Dictionary["work"];
  progress: MotionValue<number>;
  stacked: boolean;
};

function ProjectCard({ project, index, count, lang, t, progress, stacked }: ProjectCardProps) {
  const targetScale = 1 - (count - 1 - index) * 0.025;
  const scale = useTransform(progress, [index / count, 1], [1, targetScale]);
  const last = index === count - 1;
  const href = `/${lang}/work/${project.slug}`;

  return (
    <div
      className={`md:sticky ${last ? "" : "md:mb-[16vh]"}`}
      style={{ top: `calc(6rem + ${index * 16}px)` }}
    >
      <motion.div
        initial={{ opacity: 0, y: 60 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        style={stacked ? { scale, transformOrigin: "50% 0%" } : undefined}
      >
        <Spotlight
          glow={project.accent[0]}
          className="group grid overflow-hidden rounded-[2rem] border border-line bg-surface shadow-[0_-20px_60px_-30px_rgb(0_0_0/0.9)] md:h-[540px] md:grid-cols-[1fr_1.15fr]"
        >
          <div className={`flex flex-col p-6 sm:p-9 ${index % 2 ? "md:order-last" : ""}`}>
            <div className="flex items-center justify-between gap-4 font-mono text-xs tracking-[0.15em] uppercase">
              <span>
                <span className="text-acid">{String(index + 1).padStart(2, "0")}</span>
                <span className="text-dim"> / {String(count).padStart(2, "0")}</span>
              </span>
              <span className="truncate text-right text-dim">{project.year[lang]}</span>
            </div>

            <p className="mt-8 font-mono text-xs tracking-[0.12em] text-muted uppercase">{project.kind[lang]}</p>
            <h3 className="mt-3 font-display text-[clamp(2.5rem,5vw,4rem)] leading-none font-semibold tracking-[-0.04em]">
              {/* Stretched link: the whole card is clickable, the name is the accessible label. */}
              <Link
                href={href}
                data-track="project_open"
                data-track-slug={project.slug}
                data-track-from="card"
                className="after:absolute after:inset-0 after:z-30 after:rounded-[2rem] focus-visible:outline-none"
              >
                {project.name}
              </Link>
            </h3>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-fg/85">{project.tagline[lang]}</p>

            <ul className="mt-6 flex flex-wrap gap-1.5" aria-label={t.stack}>
              {project.stack.slice(0, 5).map((tech) => (
                <li key={tech} className="rounded-full border border-line px-2.5 py-1 font-mono text-[11px] text-muted">
                  {tech}
                </li>
              ))}
            </ul>

            {project.links?.length ? (
              <ul className="relative z-40 mt-5 flex flex-wrap gap-x-5 gap-y-1">
                {project.links.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      data-track="project_link"
                      data-track-slug={project.slug}
                      data-track-label={link.label}
                      className="group/link inline-flex items-center gap-1 text-sm text-muted underline-offset-4 transition-colors hover:text-acid hover:underline"
                    >
                      {link.label}
                      <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover/link:rotate-45" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="mt-auto flex items-end justify-between gap-4 pt-8">
              <p className="text-sm text-dim">
                <span className="sr-only">{t.role} : </span>
                {project.role[lang]}
              </p>
              <span
                aria-hidden="true"
                className="flex shrink-0 items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-sm font-medium transition-all duration-500 ease-out-expo group-hover:border-transparent group-hover:bg-acid group-hover:text-ink"
              >
                {t.viewCase}
                <ArrowUpRight className="size-4 transition-transform duration-500 group-hover:rotate-45" />
              </span>
            </div>
          </div>

          <div className="relative isolate m-2 min-h-[320px] overflow-hidden rounded-[1.6rem] sm:min-h-[400px] md:min-h-0">
            <CardVisual project={project} lang={lang} />
          </div>
        </Spotlight>
      </motion.div>
    </div>
  );
}

// Real captures on an accent-tinted backdrop: the framed screen recording, or
// three phone screens fanned out that spread on hover.
function CardVisual({ project, lang }: { project: Project; lang: Locale }) {
  const { media, accent } = project;
  const [center, left, right] = media.phones ?? [];
  const sizes = "(min-width: 768px) 220px, 34vw";

  return (
    <div
      className="absolute inset-0"
      style={{
        background: `radial-gradient(circle at 75% 20%, ${accent[0]}45, transparent 55%), radial-gradient(circle at 15% 85%, ${accent[1]}38, transparent 55%), #0b0b11`,
      }}
    >
      <div aria-hidden="true" className="grid-lines absolute inset-0 opacity-60" />
      {media.display === "phones" && center && left && right ? (
        <>
          <div className="absolute top-1/2 left-[24%] z-10 w-[30%] max-w-[190px] -translate-x-1/2 -translate-y-[46%] -rotate-[8deg] transition-transform duration-700 ease-out-expo group-hover:-translate-x-[62%] group-hover:-rotate-[11deg]">
            <PhoneShot shot={left} lang={lang} sizes={sizes} />
          </div>
          <div className="absolute top-1/2 left-[76%] z-10 w-[30%] max-w-[190px] -translate-x-1/2 -translate-y-[54%] rotate-[8deg] transition-transform duration-700 ease-out-expo group-hover:-translate-x-[38%] group-hover:rotate-[11deg]">
            <PhoneShot shot={right} lang={lang} sizes={sizes} />
          </div>
          <div className="absolute top-1/2 left-1/2 z-20 w-[34%] max-w-[215px] -translate-x-1/2 -translate-y-1/2 transition-transform duration-700 ease-out-expo group-hover:-translate-y-[53%]">
            <PhoneShot shot={center} lang={lang} sizes={sizes} />
          </div>
        </>
      ) : (
        <div className="absolute inset-x-[6%] top-1/2 -translate-y-1/2 transition-transform duration-700 ease-out-expo group-hover:scale-[1.03]">
          <Screen project={project} lang={lang} sizes="(min-width: 768px) 560px, 90vw" />
        </div>
      )}
    </div>
  );
}
