import Link from "next/link";
import { type Period, PERIODS } from "@/lib/admin/period";

const LABELS: Record<Period, string> = { today: "Aujourd'hui", "7d": "7 jours", "30d": "30 jours", all: "Tout" };

// Links to the same page for each period. `extra` carries the page's other
// query parameters (a link filter, for instance) across the change.
export function PeriodTabs({
  base,
  current,
  extra,
}: {
  base: string;
  current: Period;
  extra?: Record<string, string>;
}) {
  return (
    <nav aria-label="Période" className="inline-flex rounded-lg border border-line p-0.5 text-sm">
      {PERIODS.map((period) => (
        <Link
          key={period}
          href={`${base}?${new URLSearchParams({ p: period, ...extra })}`}
          aria-current={period === current ? "page" : undefined}
          className={`rounded-md px-3 py-1.5 whitespace-nowrap transition-colors ${
            period === current ? "bg-acid font-medium text-ink" : "text-muted hover:text-fg"
          }`}
        >
          {LABELS[period]}
        </Link>
      ))}
    </nav>
  );
}
