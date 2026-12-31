import Link from "next/link";
import { Suspense } from "react";
import { VisitTimeline } from "@/components/admin/visit-timeline";
import { getDb } from "@/db/client";
import { requireAdmin } from "@/lib/admin/auth";
import { adminHref } from "@/lib/admin/config";
import { getVisit } from "@/lib/admin/visits";

// Waits for the session check on the server; see the note in backoffice/layout.tsx.
export const instant = false;

async function loadVisit(id: string) {
  const db = getDb();
  if (!db) return { status: "unconfigured" as const };
  try {
    const visit = await getVisit(db, id);
    return visit ? { status: "ready" as const, visit } : { status: "missing" as const };
  } catch (error) {
    console.error("visit", error);
    return { status: "unreachable" as const };
  }
}

const NOTICES = {
  missing: "Visite introuvable.",
  unconfigured: "Base de données non configurée.",
  unreachable: "Base de données injoignable. Recharge la page dans un instant.",
} as const;

async function Visit({ params }: Pick<PageProps<"/backoffice/visites/[id]">, "params">) {
  await requireAdmin();
  const { id } = await params;
  const data = await loadVisit(id);

  return (
    <>
      <Link href={adminHref("/visites")} className="text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
        Toutes les visites
      </Link>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
        {data.status === "missing" ? "Visite introuvable" : "Visite"}
      </h1>
      <div className="mt-8">
        {data.status === "ready" ? (
          <VisitTimeline visit={data.visit} />
        ) : (
          <p className="text-muted">
            {data.status === "missing"
              ? "Cette visite n'existe pas, ou plus. Retourne à la liste pour en choisir une autre."
              : NOTICES[data.status]}
          </p>
        )}
      </div>
    </>
  );
}

export default function VisitPage({ params }: PageProps<"/backoffice/visites/[id]">) {
  return (
    <Suspense fallback={null}>
      <Visit params={params} />
    </Suspense>
  );
}
