import { formatCount } from "@/lib/admin/labels";

type Item = {
  label: string;
  value: number;
  // Text shown instead of the raw value ("50 %").
  display?: string;
  // A line of detail under the label.
  note?: string;
};

// A ranked list: each row is a name, its figure, and a thin bar for comparison.
// Bars are drawn against the largest value, or against `max` when the values
// are parts of a known whole (a rate out of 1).
export function BarList({ title, items, max }: { title: string; items: Item[]; max?: number }) {
  const top = max ?? Math.max(0, ...items.map((item) => item.value));

  return (
    <section>
      <h2 className="text-sm font-medium">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-dim">Pas encore de données</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((item, index) => {
            const share = top > 0 ? Math.min(100, Math.round((item.value / top) * 1000) / 10) : 0;
            return (
              <li key={`${index}-${item.label}`}>
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  <span className="min-w-0 truncate text-muted">{item.label}</span>
                  <span className="shrink-0 tabular-nums">{item.display ?? formatCount(item.value)}</span>
                </div>
                {item.note ? <p className="truncate text-xs text-dim">{item.note}</p> : null}
                <div className={`mt-1.5 h-1 rounded-r-full ${max === undefined ? "" : "bg-violet/15"}`}>
                  <div className="h-full min-w-0.5 rounded-r-full bg-violet" style={{ width: `${share}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
