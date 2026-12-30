import type { CSSProperties } from "react";
import { formatCount } from "@/lib/admin/labels";
import type { Overview } from "@/lib/admin/stats";

type Series = Overview["series"];

// Sizes in pixels. The plot has no viewBox, so heights are real pixels and
// widths are percentages of whatever room the page gives it.
const PLOT_HEIGHT = 160;
const TOP_ROOM = 20;
const BAR_RADIUS = 4;
const MAX_BAR_WIDTH = 24;
// Widest the plot gets on the page; used to tell when bars become too thin for a gap.
const WIDEST_PLOT = 1020;

const dayFormat = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "short" });

const slotLabel = (start: Date, bucket: "hour" | "day") =>
  bucket === "hour" ? `${start.getUTCHours()} h` : dayFormat.format(start);

const visitCount = (visits: number) => `${formatCount(visits)} ${visits > 1 ? "visites" : "visite"}`;

// Top of the vertical axis: twice a round number, just above the largest
// value, so the halfway line is a whole number too.
function axisTop(max: number): number {
  const half = Math.max(1, max / 2);
  const magnitude = 10 ** Math.floor(Math.log10(half));
  const step =
    [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8]
      .map((factor) => factor * magnitude)
      .find((value) => value >= half && Number.isInteger(value)) ?? 10 * magnitude;
  return step * 2;
}

// Up to `wanted` positions spread evenly from the first to the last.
function spread(length: number, wanted: number): number[] {
  if (length <= wanted) return Array.from({ length }, (_, index) => index);
  return Array.from({ length: wanted }, (_, index) => Math.round((index * (length - 1)) / (wanted - 1)));
}

function AxisLabels({
  series,
  bucket,
  wanted,
  className,
}: {
  series: Series;
  bucket: "hour" | "day";
  wanted: number;
  className: string;
}) {
  const slot = 100 / series.length;
  return (
    <div aria-hidden="true" className={`relative mt-2 h-4 text-xs text-dim ${className}`}>
      {spread(series.length, wanted).map((index) => (
        <span
          key={index}
          className="absolute -translate-x-1/2 whitespace-nowrap"
          style={{ left: `${(index + 0.5) * slot}%` }}
        >
          {slotLabel(series[index].start, bucket)}
        </span>
      ))}
    </div>
  );
}

// Visits over time, one bar per hour or per day. Hovering a bar names it; the
// tallest one is labelled, and the axis gives the scale for the rest.
export function VisitsChart({ series, bucket }: { series: Series; bucket: "hour" | "day" }) {
  const title = bucket === "hour" ? "Visites par heure" : "Visites par jour";

  if (series.length === 0) {
    return (
      <section>
        <h2 className="text-sm font-medium">{title}</h2>
        <p className="mt-3 text-sm text-dim">Pas encore de données</p>
      </section>
    );
  }

  const total = series.reduce((sum, point) => sum + point.visits, 0);
  const max = Math.max(...series.map((point) => point.visits));
  const peak = series.findIndex((point) => point.visits === max);
  const top = axisTop(max);
  const slot = 100 / series.length;
  const height = (visits: number) => (visits / top) * PLOT_HEIGHT;

  // Bars keep a 2px gap and never exceed 24px. When there are too many for
  // that, they touch and read as one silhouette.
  const gap = WIDEST_PLOT / series.length >= 6 ? 2 : 0;
  const barWidth = `min(${MAX_BAR_WIDTH}px, calc(100% - ${gap}px))`;
  const barGeometry = { x: `calc((100% - ${barWidth}) / 2)`, width: barWidth } as CSSProperties;

  const summary =
    total === 0
      ? `${title} : aucune visite sur la période.`
      : `${title} : ${visitCount(total)} au total, au plus ${formatCount(max)} (${slotLabel(series[peak].start, bucket)}).`;

  return (
    <section>
      <h2 className="text-sm font-medium">{title}</h2>
      {/* Room on the right for the last date, which is centred under its bar. */}
      <div className="mt-4 flex gap-3 pr-5">
        <div aria-hidden="true" className="relative w-6 shrink-0 text-right text-xs text-dim tabular-nums">
          {[top, top / 2].map((tick) => (
            <span
              key={tick}
              data-tick={tick}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: TOP_ROOM + PLOT_HEIGHT - height(tick) }}
            >
              {formatCount(tick)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative border-b border-line-strong">
            <svg role="img" aria-label={summary} width="100%" height={TOP_ROOM + PLOT_HEIGHT} className="block">
              {[top, top / 2].map((tick) => {
                const y = TOP_ROOM + PLOT_HEIGHT - height(tick) + 0.5;
                return <line key={tick} x1="0" x2="100%" y1={y} y2={y} className="stroke-line" strokeWidth="1" />;
              })}
              {series.map((point, index) => (
                <svg key={point.start.getTime()} x={`${index * slot}%`} width={`${slot}%`} height="100%" className="group">
                  <title>{`${slotLabel(point.start, bucket)} : ${visitCount(point.visits)}`}</title>
                  {/* The whole column answers to the pointer, not only the bar. */}
                  <ellipse cx="50%" cy="50%" rx="71%" ry="71%" fill="transparent" />
                  {/* Rounded on all corners, then pushed below the plot's edge so the base stays square. */}
                  <rect
                    x="15%"
                    width="70%"
                    y={TOP_ROOM + PLOT_HEIGHT - height(point.visits)}
                    height={height(point.visits) + BAR_RADIUS}
                    rx={BAR_RADIUS}
                    style={barGeometry}
                    className="fill-violet/85 transition-colors group-hover:fill-violet"
                  />
                </svg>
              ))}
            </svg>
            {max > 0 ? (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -translate-x-1/2 text-xs tabular-nums"
                style={{ left: `${(peak + 0.5) * slot}%`, bottom: height(max) + 4 }}
              >
                {formatCount(max)}
              </span>
            ) : null}
          </div>
          <AxisLabels series={series} bucket={bucket} wanted={4} className="sm:hidden" />
          <AxisLabels series={series} bucket={bucket} wanted={8} className="hidden sm:block" />
        </div>
      </div>
    </section>
  );
}
