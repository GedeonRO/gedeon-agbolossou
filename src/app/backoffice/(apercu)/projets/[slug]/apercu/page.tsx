import { Bricolage_Grotesque, Instrument_Serif } from "next/font/google";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CaseStudy } from "@/components/case-study";
import { MotionProvider } from "@/components/motion";
import { getDb } from "@/db/client";
import { requireAdmin } from "@/lib/admin/auth";
import { adminHref } from "@/lib/admin/config";
import { getDictionary } from "@/lib/content/cached";
import { previewContent } from "@/lib/content/project";
import { listProjects } from "@/lib/content/store";
import type { Locale } from "@/lib/i18n";

// Waits for the session check on the server; see the note in backoffice/layout.tsx.
export const instant = false;

// The public site's two display faces, which the admin does not load elsewhere.
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });
const instrument = Instrument_Serif({ variable: "--font-instrument", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });

type Props = PageProps<"/backoffice/projets/[slug]/apercu">;

// A project's draft, drawn as its public page would be. It sits outside the
// admin's own frame (no sidebar), so the page has the width it has on the site.
async function Preview({ params, searchParams }: Props) {
  await requireAdmin();
  const { slug } = await params;
  const lang: Locale = (await searchParams).lang === "en" ? "en" : "fr";

  const db = getDb();
  if (!db) notFound();
  const rows = await listProjects(db);
  const index = rows.findIndex((row) => row.slug === slug);
  if (index === -1) notFound();
  const project = { slug, ...previewContent(rows[index].draft) };
  const t = await getDictionary(lang);

  const here = adminHref(`/projets/${slug}/apercu`);
  const choice = (to: Locale) =>
    `rounded-md px-2.5 py-1 ${to === lang ? "bg-fg/10 font-medium text-fg" : "text-muted hover:text-fg"}`;

  return (
    <>
      <div className="sticky top-0 z-50 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line bg-ink px-4 py-2.5 text-sm sm:px-6">
        <p className="font-medium">Aperçu du brouillon</p>
        <nav aria-label="Langue de l'aperçu" className="flex gap-1">
          <Link href={`${here}?lang=fr`} aria-current={lang === "fr" ? "page" : undefined} className={choice("fr")}>
            FR
          </Link>
          <Link href={`${here}?lang=en`} aria-current={lang === "en" ? "page" : undefined} className={choice("en")}>
            EN
          </Link>
        </nav>
        <Link href={adminHref(`/projets/${slug}`)} className="ml-auto text-muted underline-offset-4 hover:text-fg hover:underline">
          Revenir au formulaire
        </Link>
      </div>
      <div lang={lang} className={`theme-dark ${bricolage.variable} ${instrument.variable}`}>
        <MotionProvider>
          {/* The link at the foot of the page leads to the next project; here, back to this one. */}
          <CaseStudy project={project} next={project} index={index} lang={lang} t={t} />
        </MotionProvider>
      </div>
    </>
  );
}

export default function PreviewPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={null}>
      <Preview params={params} searchParams={searchParams} />
    </Suspense>
  );
}
