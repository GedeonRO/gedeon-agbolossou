import Link from "next/link";
import { countryName, deviceLabel, formatDuration, formatWhen } from "@/lib/admin/labels";
import type { VisitSummary } from "@/lib/admin/visits";

export function visitPlace(visit: Pick<VisitSummary, "city" | "country">): string {
  if (visit.city && visit.country) return `${visit.city}, ${visit.country}`;
  if (visit.city) return visit.city;
  return visit.country ? countryName(visit.country) : "Lieu inconnu";
}

// How the personalized link of a visit reads, or null when it came through none.
export function visitLinkText(visit: Pick<VisitSummary, "ref" | "refLabel">): string | null {
  if (!visit.ref) return null;
  return visit.refLabel ? `lien « ${visit.refLabel} »` : `lien non enregistré « ${visit.ref} »`;
}

// One row per visit: when, where from, on what, then the journey. Each row
// opens the visit's detail.
export function VisitList({ visits, base, now }: { visits: VisitSummary[]; base: string; now: Date }) {
  if (visits.length === 0) return <p className="text-sm text-dim">Pas encore de données</p>;

  return (
    <ul className="divide-y divide-line border-y border-line">
      {visits.map((visit) => {
        const link = visitLinkText(visit);
        return (
          <li key={visit.id}>
            <Link
              href={`${base}/visites/${visit.id}`}
              className="flex flex-col gap-1 py-3 text-sm transition-colors hover:bg-white/[0.03] sm:flex-row sm:gap-6 sm:px-2"
            >
              <time dateTime={visit.startedAt.toISOString()} className="shrink-0 text-dim tabular-nums sm:w-28">
                {formatWhen(visit.startedAt, now)}
              </time>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap gap-x-4">
                  <span>{visitPlace(visit)}</span>
                  <span className="text-muted">{deviceLabel(visit.device, visit.os)}</span>
                  <span className="text-muted">via {visit.source}</span>
                  {link ? <span className="text-muted">{link}</span> : null}
                </span>
                <span className="mt-0.5 block truncate text-muted">{visit.steps.join(" → ")}</span>
              </span>
              <span className="shrink-0 text-muted tabular-nums">{formatDuration(visit.durationMs)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
