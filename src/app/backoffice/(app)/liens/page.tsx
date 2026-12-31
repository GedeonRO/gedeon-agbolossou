import { Suspense } from "react";
import { LinkForm } from "@/components/admin/link-form";
import { LinkTable } from "@/components/admin/link-table";
import { site } from "@/content/site";
import { getDb } from "@/db/client";
import { archiveLinkAction } from "@/lib/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";
import { adminHref } from "@/lib/admin/config";
import { listLinks } from "@/lib/admin/links";

// Waits for the session check on the server; see the note in backoffice/layout.tsx.
export const instant = false;

async function loadLinks() {
  const db = getDb();
  if (!db) return { status: "unconfigured" as const };
  try {
    return { status: "ready" as const, links: await listLinks(db), now: new Date() };
  } catch (error) {
    console.error("links", error);
    return { status: "unreachable" as const };
  }
}

async function Links() {
  await requireAdmin();
  const data = await loadLinks();

  return (
    <>
      <h1 className="font-display text-3xl font-semibold tracking-tight">Liens</h1>
      <p className="mt-3 max-w-prose text-muted">
        Un lien personnalisé est l&apos;adresse du site suivie d&apos;un code. Donne-en un différent à chaque personne
        ou candidature : ses visites apparaîtront sous son nom.
      </p>

      {data.status === "ready" ? (
        <>
          <section className="mt-10">
            <h2 className="text-sm font-medium">Nouveau lien</h2>
            <div className="mt-4">
              <LinkForm siteUrl={site.url} />
            </div>
          </section>
          <section className="mt-12">
            <h2 className="text-sm font-medium">Liens en service</h2>
            <div className="mt-3">
              <LinkTable
                links={data.links}
                siteUrl={site.url}
                base={adminHref()}
                now={data.now}
                archive={archiveLinkAction}
              />
            </div>
          </section>
        </>
      ) : (
        <p className="mt-8 text-muted">
          {data.status === "unconfigured"
            ? "Base de données non configurée."
            : "Base de données injoignable. Recharge la page dans un instant."}
        </p>
      )}
    </>
  );
}

export default function LinksPage() {
  return (
    <Suspense fallback={null}>
      <Links />
    </Suspense>
  );
}
