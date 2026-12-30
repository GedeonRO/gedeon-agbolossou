import type { ReactNode } from "react";
import { countryName, deviceLabel, formatClock, formatDay, formatDuration } from "@/lib/admin/labels";
import type { VisitDetail } from "@/lib/admin/visits";
import { visitLinkText } from "./visit-list";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  );
}

// Everything known about one visit, then what happened during it, in order.
export function VisitTimeline({ visit }: { visit: VisitDetail }) {
  const place =
    [visit.city, visit.city ? null : visit.region, visit.country ? countryName(visit.country) : null]
      .filter(Boolean)
      .join(", ") || "Lieu inconnu";
  const device = [deviceLabel(visit.device, visit.os), visit.browser].filter(Boolean).join(", ");
  const origin = visit.referrerHost ? `${visit.source} (${visit.referrerHost})` : visit.source;
  const campaign = [visit.utmSource, visit.utmMedium, visit.utmCampaign].filter(Boolean).join(" / ");
  const link = visitLinkText(visit);

  return (
    <>
      <dl className="grid gap-x-8 gap-y-5 border-y border-line py-6 sm:grid-cols-2 lg:grid-cols-4">
        <Fact label="Début">{`${formatDay(visit.startedAt)} à ${formatClock(visit.startedAt)}`}</Fact>
        <Fact label="Temps passé">{formatDuration(visit.durationMs)}</Fact>
        <Fact label="Lieu">{place}</Fact>
        <Fact label="Appareil">{device}</Fact>
        <Fact label="Provenance">{origin}</Fact>
        {link ? <Fact label="Lien personnalisé">{link}</Fact> : null}
        {campaign ? <Fact label="Campagne">{campaign}</Fact> : null}
        <Fact label="Page d'arrivée">{visit.landingPath}</Fact>
        {visit.browserLang ? <Fact label="Langue du navigateur">{visit.browserLang}</Fact> : null}
      </dl>

      <section className="mt-10">
        <h2 className="text-sm font-medium">Parcours</h2>
        {visit.timeline.length === 0 ? (
          <p className="mt-3 text-sm text-dim">Rien d&apos;enregistré pour cette visite.</p>
        ) : (
          <ol className="mt-4 ml-1 border-l border-line">
            {visit.timeline.map((item, index) => (
              <li key={index} className="relative flex flex-wrap items-baseline gap-x-4 py-2 pl-6">
                {/* Pages are the stops of the journey; what happened on them is marked smaller. */}
                <span
                  aria-hidden="true"
                  className={`absolute top-4 left-0 -translate-x-1/2 rounded-full ${
                    item.kind === "page" ? "size-2.5 bg-violet" : "size-1.5 bg-dim"
                  }`}
                />
                <time dateTime={item.at.toISOString()} className="text-sm text-dim tabular-nums">
                  {formatClock(item.at)}
                </time>
                <span className={item.kind === "page" ? "font-medium" : "text-muted"}>{item.label}</span>
                {item.kind === "page" ? (
                  <>
                    <span className="text-sm break-all text-dim">{item.path}</span>
                    <span className="ml-auto text-sm text-muted tabular-nums">{formatDuration(item.durationMs)}</span>
                  </>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
