import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseStudy } from "@/components/case-study";
import { getDictionary, getProjects } from "@/lib/content/cached";
import { defaultLocale, hasLocale, locales } from "@/lib/i18n";

// The complete page, never the shell shared by all projects: a project
// published after the build would first be shown as missing, then keep the
// home page's title and canonical address. Its first visit waits instead.
export const ensureStatic = "navigation";

// Every project online, in both languages. A project published later gets its
// page on the first visit. At least one entry is required, so with no project
// online a placeholder stands in, which the page answers as missing.
export async function generateStaticParams() {
  const projects = await getProjects();
  if (projects.length === 0) return [{ lang: defaultLocale, slug: "-" }];
  return locales.flatMap((lang) => projects.map((project) => ({ lang, slug: project.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/work/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const project = (await getProjects()).find((each) => each.slug === slug);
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
  if (!hasLocale(lang)) notFound();

  const [projects, t] = await Promise.all([getProjects(), getDictionary(lang)]);
  const index = projects.findIndex((project) => project.slug === slug);
  if (index === -1) notFound();

  return (
    <CaseStudy
      project={projects[index]}
      next={projects[(index + 1) % projects.length]}
      index={index}
      lang={lang}
      t={t}
    />
  );
}
