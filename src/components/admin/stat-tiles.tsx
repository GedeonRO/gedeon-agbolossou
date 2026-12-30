import { formatCount, formatDuration } from "@/lib/admin/labels";
import type { Overview } from "@/lib/admin/stats";

export function StatTiles({ totals }: { totals: Overview["totals"] }) {
  const tiles = [
    { label: "Visiteurs", value: formatCount(totals.visitors) },
    { label: "Visites", value: formatCount(totals.visits) },
    { label: "Pages vues", value: formatCount(totals.pageviews) },
    { label: "Temps moyen par visite", value: formatDuration(totals.avgDurationMs) },
    { label: "CV téléchargés", value: formatCount(totals.cvDownloads) },
  ];

  return (
    <section aria-label="Chiffres de la période" className="border-y border-line py-6">
      <dl className="grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((tile) => (
          <div key={tile.label} className="flex flex-col-reverse">
            <dt className="mt-1 text-sm text-muted">{tile.label}</dt>
            <dd className="font-display text-3xl font-semibold tracking-tight tabular-nums">{tile.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 max-w-prose text-xs text-dim">
        Un visiteur est reconnu pendant une journée seulement : une personne venue deux jours différents compte deux
        fois.
      </p>
    </section>
  );
}
