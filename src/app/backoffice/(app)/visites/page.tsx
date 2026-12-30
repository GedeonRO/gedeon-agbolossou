import Link from "next/link";
import { Suspense } from "react";
import { Pagination } from "@/components/admin/pagination";
import { PeriodTabs } from "@/components/admin/period-tabs";
import { VisitList } from "@/components/admin/visit-list";
import { getDb } from "@/db/client";
import { requireAdmin } from "@/lib/admin/auth";
import { adminHref } from "@/lib/admin/config";
import { parsePeriod, type Period, periodRange } from "@/lib/admin/period";
import { listVisits } from "@/lib/admin/visits";
import { normalizeRef } from "@/lib/tracking/protocol";

// Waits for the session check on the server; see the note in backoffice/layout.tsx.
export const instant = false;

const PAGE_SIZE = 50;

async function loadVisits(period: Period, ref: string | null, requestedPage: number) {
  const db = getDb();
  if (!db) return { status: "unconfigured" as const };

  const now = new Date();
  const options = { range: periodRange(period, now), ref: ref ?? undefined, limit: PAGE_SIZE };
  try {
    let page = requestedPage;
    let result = await listVisits(db, { ...options, offset: (page - 1) * PAGE_SIZE });
    // A page number past the end shows the last page instead of an empty one.
    if (result.visits.length === 0 && result.total > 0) {
      page = Math.ceil(result.total / PAGE_SIZE);
      result = await listVisits(db, { ...options, offset: (page - 1) * PAGE_SIZE });
    }
    return { status: "ready" as const, now, page, ...result };
  } catch (error) {
    console.error("visits", error);
    return { status: "unreachable" as const };
  }
}

async function Visits({ searchParams }: Pick<PageProps<"/backoffice/visites">, "searchParams">) {
  await requireAdmin();
  const params = await searchParams;
  const period = parsePeriod(params.p);
  const ref = normalizeRef(params.lien);
  const requestedPage = typeof params.page === "string" && /^\d{1,6}$/.test(params.page) ? Number(params.page) : 1;

  const admin = adminHref();
  const base = adminHref("/visites");
  const filter = ref ? { lien: ref } : undefined;
  const data = await loadVisits(period, ref, Math.max(1, requestedPage));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-semibold tracking-tight">Visites</h1>
        <PeriodTabs base={base} current={period} extra={filter} />
      </div>

      {ref ? (
        <p className="mt-6 text-sm">
          <span className="text-muted">Visites venues par le lien </span>
          {data.status === "ready" && data.visits[0]?.refLabel ? `« ${data.visits[0].refLabel} »` : `« ${ref} »`}
          <Link
            href={`${base}?${new URLSearchParams({ p: period })}`}
            className="ml-4 text-muted underline underline-offset-4 hover:text-fg"
          >
            Retirer le filtre
          </Link>
        </p>
      ) : null}

      <div className="mt-8">
        {data.status === "ready" ? (
          <>
            <VisitList visits={data.visits} base={admin} now={data.now} />
            <div className="mt-6">
              <Pagination
                base={base}
                query={{ p: period, ...filter }}
                page={data.page}
                pageSize={PAGE_SIZE}
                total={data.total}
              />
            </div>
          </>
        ) : (
          <p className="text-muted">
            {data.status === "unconfigured"
              ? "Base de données non configurée."
              : "Base de données injoignable. Recharge la page dans un instant."}
          </p>
        )}
      </div>
    </>
  );
}

export default function VisitsPage({ searchParams }: PageProps<"/backoffice/visites">) {
  return (
    <Suspense fallback={null}>
      <Visits searchParams={searchParams} />
    </Suspense>
  );
}
