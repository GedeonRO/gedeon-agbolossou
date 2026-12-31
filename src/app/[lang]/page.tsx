import { notFound } from "next/navigation";
import { About } from "@/components/about";
import { Contact } from "@/components/contact";
import { Expertise } from "@/components/expertise";
import { Hero } from "@/components/hero";
import { Marquee } from "@/components/marquee";
import { ProjectStack } from "@/components/project-stack";
import { SectionHeading } from "@/components/section-heading";
import { Stack } from "@/components/stack";
import { Stats } from "@/components/stats";
import { getDictionary, getProjects } from "@/lib/content/cached";
import { hasLocale } from "@/lib/i18n";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const [t, projects] = await Promise.all([getDictionary(lang), getProjects()]);

  return (
    <main id="main">
      <Hero lang={lang} t={t.hero} role={t.meta.role} terminal={t.terminal} />
      <Marquee />
      <div className="pt-10">
        <Stats lang={lang} stats={t.stats} />
      </div>

      <section id="work" aria-labelledby="work-title" className="relative pt-28 pb-8 sm:pt-36">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading id="work-title" index="01" eyebrow={t.work.eyebrow} title={t.work.title} intro={t.work.intro} />
          <div className="mt-16 md:mt-20">
            <ProjectStack lang={lang} t={t.work} projects={projects} />
          </div>
        </div>
      </section>

      <About lang={lang} t={t.about} />
      <Expertise t={t.expertise} />
      <Stack t={t.stack} />
      <Contact lang={lang} t={t.contact} cvLabel={t.about.cv} />
    </main>
  );
}
