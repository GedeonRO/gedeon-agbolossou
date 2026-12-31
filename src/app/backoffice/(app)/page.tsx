import Link from "next/link";
import { Suspense } from "react";
import { BarList } from "@/components/admin/bar-list";
import { PeriodTabs } from "@/components/admin/period-tabs";
import { StatTiles } from "@/components/admin/stat-tiles";
import { VisitList } from "@/components/admin/visit-list";
import { VisitsChart } from "@/components/admin/visits-chart";
import { getDb } from "@/db/client";
import { requireAdmin } from "@/lib/admin/auth";
import { adminHref } from "@/lib/admin/config";
import { countryName, deviceLabel, eventLabel, languageName, pageLabel, sectionLabel } from "@/lib/admin/labels";
import { parsePeriod, periodRange } from "@/lib/admin/period";
import { type Count, detailKey, getOverview } from "@/lib/admin/stats";
import { knownProjectNames, listVisits } from "@/lib/admin/visits";

// Waits for the session check on the server; see the note in backoffice/layout.tsx.
export const instant = false;

const RECENT_VISITS = 20;

const toItems = (counts: Count[]) => counts.map((item) => ({ label: item.label, value: item.count }));

async function loadOverview(period: ReturnType<typeof parsePeriod>) {
  const db = getDb();
  if (!db) return { status: "unconfigured" as const };

  const now = new Date();
  const range = periodRange(period, now);
  try {
    const [overview, recent, names] = await Promise.all([
      getOverview(db, range),
      listVisits(db, { range, limit: RECENT_VISITS, offset: 0 }),
      knownProjectNames(db),
    ]);
    return { status: "ready" as const, now, range, overview, recent, names };
  } catch (error) {
    console.error("overview", error);
    return { status: "unreachable" as const };
  }
}

async function Overview({ searchParams }: Pick<PageProps<"/backoffice">, "searchParams">) {
  await requireAdmin();
  const period = parsePeriod((await searchParams).p);
  const base = adminHref();
  const data = await loadOverview(period);

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Vue d&apos;ensemble</h1>
      <PeriodTabs base={base} current={period} />
    </div>
  );

  if (data.status !== "ready") {
    return (
      <>
        {header}
        <p className="mt-8 text-muted">
          {data.status === "unconfigured"
            ? "Base de données non configurée."
            : "Base de données injoignable. Recharge la page dans un instant."}
        </p>
      </>
    );
  }

  const { overview, recent, range, now, names } = data;
  return (
    <>
      {header}
      <div className="mt-8 space-y-12">
        <StatTiles totals={overview.totals} />
        <VisitsChart series={overview.series} bucket={range.bucket} />

        <div className="grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          <BarList title="Provenance" items={toItems(overview.sources)} />
          <BarList
            title="Projets vus"
            items={overview.projects.map((project) => ({
              label: pageLabel("project", project.slug, names),
              value: project.visits,
            }))}
          />
          <BarList
            title="Sections de l'accueil"
            max={1}
            items={overview.sections.map((item) => ({
              label: sectionLabel(item.section),
              value: item.rate,
              display: `${Math.round(item.rate * 100)} %`,
            }))}
          />
          <BarList
            title="Clics"
            items={overview.clicks.map((click) => {
              const key = detailKey(click.name);
              return {
                label: eventLabel(click.name, key && click.detail ? { [key]: click.detail } : {}, names),
                value: click.count,
              };
            })}
          />
          <BarList
            title="Pays et villes"
            items={overview.countries.map((place) => ({
              label: countryName(place.country),
              value: place.count,
              note: place.cities.map((city) => city.label).join(", ") || undefined,
            }))}
          />
          <BarList
            title="Appareils"
            items={overview.devices.types.map((item) => ({
              label: deviceLabel(item.label as Parameters<typeof deviceLabel>[0], null),
              value: item.count,
            }))}
          />
          <BarList title="Systèmes" items={toItems(overview.devices.os)} />
          <BarList title="Navigateurs" items={toItems(overview.devices.browsers)} />
          <BarList
            title="Langues"
            items={overview.devices.languages.map((item) => ({ label: languageName(item.label), value: item.count }))}
          />
        </div>

        <section>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-sm font-medium">Dernières visites</h2>
            <Link href={adminHref("/visites")} className="text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
              Toutes les visites
            </Link>
          </div>
          <div className="mt-3">
            <VisitList visits={recent.visits} base={base} now={now} />
          </div>
        </section>
      </div>
    </>
  );
}

export default function OverviewPage({ searchParams }: PageProps<"/backoffice">) {
  return (
    <Suspense fallback={null}>
      <Overview searchParams={searchParams} />
    </Suspense>
  );
}
