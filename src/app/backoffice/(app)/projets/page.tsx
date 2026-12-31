import { Suspense } from "react";
import { NewProjectForm } from "@/components/admin/new-project-form";
import { ProjectList } from "@/components/admin/project-list";
import { projects as codeProjects } from "@/content/projects";
import { site } from "@/content/site";
import { getDb } from "@/db/client";
import { requireAdmin } from "@/lib/admin/auth";
import { adminHref } from "@/lib/admin/config";
import { createProjectAction, importProjectsAction, moveProjectAction, setHiddenAction } from "@/lib/admin/content-actions";
import { listProjects, projectStatus } from "@/lib/content/store";

// Waits for the session check on the server; see the note in backoffice/layout.tsx.
export const instant = false;

async function loadProjects() {
  const db = getDb();
  if (!db) return { status: "unconfigured" as const };
  try {
    const rows = await listProjects(db);
    return {
      status: "ready" as const,
      rows: rows.map((row) => ({ slug: row.slug, name: row.draft.name, status: projectStatus(row) })),
    };
  } catch (error) {
    console.error("projects", error instanceof Error ? error.name : error);
    return { status: "unreachable" as const };
  }
}

// Before the import: the site shows the projects written in the code, and
// nothing can be edited yet.
function BeforeImport() {
  const count = codeProjects.length;
  return (
    <>
      <p className="mt-8 max-w-prose text-muted">
        Le site affiche pour l&apos;instant les {count} projets écrits dans son code. Importe-les pour les modifier
        ici, en ajouter et changer leur ordre. Rien ne change sur le site au moment de l&apos;import.
      </p>
      <form action={importProjectsAction} className="mt-5">
        <button type="submit" className="rounded-lg bg-acid px-5 py-2.5 font-medium text-ink">
          Importer les {count} projets du site
        </button>
      </form>
      <ol className="mt-8 divide-y divide-line border-y border-line">
        {codeProjects.map((project) => (
          <li key={project.slug} className="py-3">
            <p className="font-medium">{project.name}</p>
            <p className="mt-0.5 text-sm text-muted">/work/{project.slug}</p>
          </li>
        ))}
      </ol>
    </>
  );
}

async function Projects() {
  await requireAdmin();
  const data = await loadProjects();

  return (
    <>
      <h1 className="font-display text-3xl font-semibold tracking-tight">Projets</h1>

      {data.status !== "ready" ? (
        <p className="mt-8 text-muted">
          {data.status === "unconfigured"
            ? "Base de données non configurée."
            : "Base de données injoignable. Recharge la page dans un instant."}
        </p>
      ) : data.rows.length === 0 ? (
        <BeforeImport />
      ) : (
        <>
          <p className="mt-3 max-w-prose text-muted">
            Dans l&apos;ordre du site. Un brouillon n&apos;est visible que d&apos;ici ; un projet masqué garde son
            contenu mais sa page ne répond plus.
          </p>
          <div className="mt-8">
            <ProjectList rows={data.rows} base={adminHref()} move={moveProjectAction} setHidden={setHiddenAction} />
          </div>
          <section className="mt-12">
            <h2 className="text-sm font-medium">Nouveau projet</h2>
            <div className="mt-4">
              <NewProjectForm siteUrl={site.url} create={createProjectAction} />
            </div>
          </section>
        </>
      )}
    </>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={null}>
      <Projects />
    </Suspense>
  );
}
