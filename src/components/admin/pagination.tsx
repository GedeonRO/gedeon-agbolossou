import Link from "next/link";
import { formatCount } from "@/lib/admin/labels";

// "51–100 sur 164" with links to the pages before and after. `query` holds the
// page's other parameters, which the links keep.
export function Pagination({
  base,
  query,
  page,
  pageSize,
  total,
}: {
  base: string;
  query: Record<string, string>;
  page: number;
  pageSize: number;
  total: number;
}) {
  if (total === 0) return null;

  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  const href = (target: number) => `${base}?${new URLSearchParams({ ...query, page: String(target) })}`;
  const linkClass = "rounded-md border border-line px-3 py-1.5 text-muted transition-colors hover:text-fg";

  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-4 text-sm">
      <span className="text-muted tabular-nums">{`${formatCount(first)}–${formatCount(last)} sur ${formatCount(total)}`}</span>
      <span className="flex gap-2">
        {page > 1 ? (
          <Link href={href(page - 1)} className={linkClass}>
            Précédent
          </Link>
        ) : null}
        {last < total ? (
          <Link href={href(page + 1)} className={linkClass}>
            Suivant
          </Link>
        ) : null}
      </span>
    </nav>
  );
}
