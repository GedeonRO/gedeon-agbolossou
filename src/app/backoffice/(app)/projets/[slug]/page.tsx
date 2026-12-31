import Link from "next/link";
import { Suspense } from "react";
import { ProjectForm } from "@/components/admin/project-form";
import { getDb } from "@/db/client";
import { requireAdmin } from "@/lib/admin/auth";
import { adminHref } from "@/lib/admin/config";
import { uploadsEnabled } from "@/lib/admin/uploads";
import { toForm } from "@/lib/content/project";
import { findProject, projectStatus } from "@/lib/content/store";

// Waits for the session check on the server; see the note in backoffice/layout.tsx.
export const instant = false;

async function loadProject(slug: string) {
  const db = getDb();
  if (!db) return { status: "unconfigured" as const };
  try {
    const row = await findProject(db, slug);
    return row ? { status: "ready" as const, row } : { status: "missing" as const };
  } catch (error) {
    console.error("project", error instanceof Error ? error.name : error);
    return { status: "unreachable" as const };
  }
}

const NOTICES = {
  missing: "Ce projet n'existe pas, ou plus. Retourne à la liste pour en choisir un autre.",
  unconfigured: "Base de données non configurée.",
  unreachable: "Base de données injoignable. Recharge la page dans un instant.",
} as const;

async function Project({ params }: Pick<PageProps<"/backoffice/projets/[slug]">, "params">) {
  await requireAdmin();
  const { slug } = await params;
  const data = await loadProject(slug);

  if (data.status !== "ready") {
    return (
      <>
        <Link href={adminHref("/projets")} className="text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
          Tous les projets
        </Link>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
          {data.status === "missing" ? "Projet introuvable" : "Projet"}
        </h1>
        <p className="mt-8 text-muted">{NOTICES[data.status]}</p>
      </>
    );
  }

  return (
    // A project's form starts afresh when another project is opened.
    <ProjectForm
      key={slug}
      slug={slug}
      initial={toForm(data.row.draft)}
      status={projectStatus(data.row)}
      base={adminHref()}
      uploadUrl={uploadsEnabled() ? adminHref("/medias/envoi") : null}
    />
  );
}

export default function ProjectPage({ params }: PageProps<"/backoffice/projets/[slug]">) {
  return (
    <Suspense fallback={null}>
      <Project params={params} />
    </Suspense>
  );
}
