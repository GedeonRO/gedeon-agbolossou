import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "@/components/icons";
import { PhoneShot, Screen } from "@/components/media";
import { Reveal } from "@/components/motion";
import { Spotlight } from "@/components/spotlight";
import { dictionary } from "@/content/dictionary";
import { getProject, projects } from "@/content/projects";
import { hasLocale, locales } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.flatMap((lang) => projects.map((project) => ({ lang, slug: project.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/work/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const project = getProject(slug);
  if (!hasLocale(lang) || !project) return {};
  return {
    title: project.name,
    description: project.tagline[lang],
    alternates: {
      canonical: `/${lang}/work/${slug}`,
      languages: { fr: `/fr/work/${slug}`, en: `/en/work/${slug}` },
    },
    openGraph: { title: project.name, description: project.tagline[lang] },
  };
}

export default async function CaseStudyPage({ params }: PageProps<"/[lang]/work/[slug]">) {
  const { lang, slug } = await params;
  const project = getProject(slug);
  if (!hasLocale(lang) || !project) notFound();

  const t = dictionary[lang];
  const index = projects.indexOf(project);
  const next = projects[(index + 1) % projects.length];
  const [accent, accent2] = project.accent;
  const { media } = project;
  const backdrop = `radial-gradient(circle at 80% 10%, ${accent}40, transparent 55%), radial-gradient(circle at 10% 90%, ${accent2}33, transparent 55%), #0b0b11`;
  const phoneCols = media.phones && media.phones.length > 3 ? "lg:grid-cols-5" : "lg:mx-auto lg:max-w-3xl";

  return (
    <main id="main" className="relative isolate overflow-x-clip">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-[90vh]"
        style={{
          background: `radial-gradient(60% 50% at 80% 0%, ${accent}30, transparent 70%), radial-gradient(50% 40% at 0% 20%, ${accent2}22, transparent 70%)`,
        }}
      >
        <div className="grid-lines absolute inset-0" />
      </div>

      {/* Header */}
      <header className="mx-auto max-w-6xl px-4 pt-32 sm:px-6 sm:pt-40">
        <div className="animate-settle">
          <Link
            href={`/${lang}#work`}
            className="group inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm text-muted transition-colors hover:border-line-strong hover:text-fg"
          >
            <ArrowLeft className="size-4 transition-transform duration-300 group-hover:-translate-x-0.5" />
            {t.caseStudy.back}
          </Link>
          <p className="mt-12 flex flex-wrap items-center gap-3 font-mono text-xs tracking-[0.15em] text-dim uppercase">
            <span className="text-acid">{String(index + 1).padStart(2, "0")}</span>
            <span className="h-px w-8 bg-line-strong" />
            {project.kind[lang]}
          </p>
          <h1 className="mt-5 font-display text-[clamp(3.5rem,12vw,9.5rem)] leading-[0.85] font-semibold tracking-[-0.05em]">
            {project.name}
          </h1>
          <p className="mt-8 max-w-3xl text-[clamp(1.25rem,2.4vw,1.75rem)] leading-snug text-fg/90 text-balance">
            {project.tagline[lang]}
          </p>
        </div>

        <div className="animate-enter" style={{ animationDelay: "0.1s" }}>
          <dl className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
            {[
              [t.work.year, project.year[lang]],
              [t.work.role, project.role[lang]],
              [t.work.status, project.status[lang]],
            ].map(([label, value]) => (
              <div key={label} className="bg-ink-2 p-5">
                <dt className="font-mono text-[11px] tracking-[0.15em] text-dim uppercase">{label}</dt>
                <dd className="mt-2 text-fg">{value}</dd>
              </div>
            ))}
          </dl>
          {project.links?.length ? (
            <ul className="mt-5 flex flex-wrap gap-2">
              {project.links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    data-track="project_link"
                    data-track-slug={project.slug}
                    data-track-label={link.label}
                    className="group inline-flex items-center gap-1.5 rounded-full bg-white/5 px-4 py-2 text-sm transition-colors hover:bg-acid hover:text-ink"
                  >
                    {link.label}
                    <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:rotate-45" />
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </header>

      {/* Main visual: the framed recording, or the app's phone screens */}
      <div className="mx-auto mt-16 max-w-6xl animate-enter px-4 sm:px-6" style={{ animationDelay: "0.2s" }}>
        <div className="relative isolate overflow-hidden rounded-[2rem] border border-line" style={{ background: backdrop }}>
          <div aria-hidden="true" className="grid-lines absolute inset-0 -z-10 opacity-60" />
          {media.display === "phones" && media.phones ? (
            <div className="px-5 pt-8 pb-10 sm:px-10 sm:pt-12 sm:pb-16">
              <h2 className="sr-only">{t.caseStudy.app}</h2>
              <ul className={`grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 ${phoneCols}`}>
                {media.phones.map((shot, i) => (
                  <li key={shot.src} className={i % 2 ? "lg:translate-y-10" : ""}>
                    <PhoneShot shot={shot} lang={lang} sizes="(min-width: 1024px) 220px, (min-width: 640px) 30vw, 45vw" preload={i < 3} />
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="p-[3%] sm:p-[5%]">
              <Screen project={project} lang={lang} sizes="(min-width: 1152px) 1000px, 90vw" />
            </div>
          )}
        </div>
      </div>

      {/* Metrics */}
      <section aria-label={t.caseStudy.highlights} className="mx-auto max-w-6xl px-4 sm:px-6">
        <dl className="grid grid-cols-2 gap-px overflow-hidden border-b border-line md:grid-flow-col md:auto-cols-fr md:grid-cols-none">
          {project.metrics.map((metric, i) => (
            <Reveal key={metric.label.en} delay={i * 0.06} className="flex flex-col-reverse gap-2 py-10 pr-4">
              <dt className="text-sm text-muted">{metric.label[lang]}</dt>
              <dd className="font-display text-[clamp(2.5rem,5vw,3.5rem)] leading-none font-semibold tracking-[-0.04em]">
                {metric.value}
              </dd>
            </Reveal>
          ))}
        </dl>
      </section>

      {/* Context + what I built */}
      <div className="mx-auto grid max-w-6xl gap-16 px-4 py-24 sm:px-6 lg:grid-cols-[1fr_1.4fr] lg:gap-24">
        <Reveal>
          <h2 className="font-mono text-xs tracking-[0.2em] text-dim uppercase">{t.caseStudy.context}</h2>
          <p className="mt-6 text-xl leading-relaxed text-fg/90">{project.context[lang]}</p>
        </Reveal>
        <Reveal delay={0.1}>
          <h2 className="font-mono text-xs tracking-[0.2em] text-dim uppercase">{t.caseStudy.built}</h2>
          <ol className="mt-6 divide-y divide-line border-y border-line">
            {project.built[lang].map((item, i) => (
              <li key={item} className="flex gap-5 py-5 text-lg leading-relaxed text-muted">
                <span className="mt-1 font-mono text-xs text-acid">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-fg/85">{item}</span>
              </li>
            ))}
          </ol>
        </Reveal>
      </div>

      {/* Highlights */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal>
          <h2 className="font-display text-[clamp(2rem,4.5vw,3.5rem)] leading-none font-semibold tracking-[-0.03em]">
            {t.caseStudy.highlights}
          </h2>
        </Reveal>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {project.highlights[lang].map((highlight, i) => (
            <li key={highlight.title}>
              <Reveal delay={i * 0.08} className="h-full">
                <Spotlight glow={i % 2 ? accent2 : accent} className="h-full rounded-3xl border border-line bg-surface/60 p-7">
                  <span
                    className="block h-1 w-10 rounded-full"
                    style={{ background: `linear-gradient(90deg, ${accent}, ${accent2})` }}
                  />
                  <h3 className="mt-6 font-display text-xl font-semibold tracking-tight">{highlight.title}</h3>
                  <p className="mt-3 leading-relaxed text-muted">{highlight.body}</p>
                </Spotlight>
              </Reveal>
            </li>
          ))}
        </ul>

        <Reveal className="mt-10">
          <ul className="flex flex-wrap gap-2" aria-label={t.work.stack}>
            {project.stack.map((tech) => (
              <li key={tech} className="rounded-full border border-line px-4 py-2 font-mono text-xs text-muted">
                {tech}
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      {/* The product's website, for projects whose main visual is the app */}
      {media.display === "phones" && media.video ? (
        <section className="mx-auto max-w-6xl px-4 pt-28 sm:px-6">
          <Reveal>
            <h2 className="font-display text-[clamp(2rem,4.5vw,3.5rem)] leading-none font-semibold tracking-[-0.03em]">
              {t.caseStudy.site}
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="mt-10">
            <div className="rounded-[2rem] border border-line p-[3%] sm:p-[5%]" style={{ background: backdrop }}>
              <Screen project={project} lang={lang} sizes="(min-width: 1152px) 1000px, 90vw" />
            </div>
          </Reveal>
        </section>
      ) : null}

      {/* Gallery */}
      {media.gallery?.length ? (
        <section className="mx-auto max-w-6xl px-4 pt-28 sm:px-6">
          <Reveal>
            <h2 className="font-display text-[clamp(2rem,4.5vw,3.5rem)] leading-none font-semibold tracking-[-0.03em]">
              {t.caseStudy.gallery}
            </h2>
          </Reveal>
          <div className="mt-10 gap-5 md:columns-2">
            {media.gallery.map((shot, i) => (
              <Reveal key={shot.src} delay={(i % 2) * 0.08} className="mb-5 break-inside-avoid">
                <figure className="overflow-hidden rounded-2xl border border-line bg-surface">
                  <Image
                    src={shot.src}
                    alt={shot.alt[lang]}
                    width={shot.width}
                    height={shot.height}
                    sizes="(min-width: 768px) 560px, 100vw"
                    className="h-auto w-full"
                  />
                  <figcaption className="border-t border-line px-4 py-3 text-sm text-dim">{shot.alt[lang]}</figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </section>
      ) : null}

      {/* Next project */}
      <section className="mx-auto max-w-6xl px-4 py-28 sm:px-6 sm:py-36">
        <Reveal>
          <Link
            href={`/${lang}/work/${next.slug}`}
            data-track="project_open"
            data-track-slug={next.slug}
            data-track-from="next"
            className="group relative isolate block overflow-hidden rounded-[2rem] border border-line p-8 transition-colors hover:border-line-strong sm:p-12"
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 opacity-40 transition-opacity duration-700 group-hover:opacity-100"
              style={{
                background: `radial-gradient(circle at 85% 50%, ${next.accent[0]}40, transparent 55%)`,
              }}
            />
            <p className="font-mono text-xs tracking-[0.2em] text-dim uppercase">{t.caseStudy.next}</p>
            <div className="mt-4 flex items-end justify-between gap-6">
              <div>
                <p className="font-display text-[clamp(2.75rem,8vw,6rem)] leading-[0.9] font-semibold tracking-[-0.045em]">
                  {next.name}
                </p>
                <p className="mt-4 max-w-xl text-muted">{next.tagline[lang]}</p>
              </div>
              <span className="grid size-14 shrink-0 place-items-center rounded-full bg-fg text-ink transition-transform duration-500 ease-out-expo group-hover:translate-x-1 group-hover:bg-acid sm:size-20">
                <ArrowRight className="size-6" />
              </span>
            </div>
          </Link>
        </Reveal>
      </section>
    </main>
  );
}
