import Link from "next/link";
import { ArrowDown, ArrowUp } from "@/components/icons";
import type { ProjectStatus } from "@/lib/content/store";

type Row = { slug: string; name: string; status: ProjectStatus };
type FormAction = (formData: FormData) => Promise<void>;

export function statusLabel(status: ProjectStatus): string {
  const state = status.state === "draft" ? "Brouillon" : status.state === "online" ? "En ligne" : "Masqué";
  return status.changed ? `${state} · modifications non publiées` : state;
}

// A mark beside the state's name: filled for online, dim for hidden, hollow
// for a draft. The words carry the meaning; the mark only helps the eye.
export function StatusMark({ state }: { state: ProjectStatus["state"] }) {
  const look = state === "online" ? "bg-acid" : state === "hidden" ? "bg-dim" : "border border-dim";
  return <span aria-hidden="true" className={`inline-block size-2 shrink-0 rounded-full ${look}`} />;
}

const ICON_BUTTON =
  "grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-fg/5 hover:text-fg disabled:pointer-events-none disabled:opacity-30";
const QUIET_BUTTON = "rounded-md px-3 py-1.5 text-sm text-muted transition-colors hover:bg-fg/5 hover:text-fg";

function Move({ slug, delta, disabled, action }: { slug: string; delta: -1 | 1; disabled: boolean; action: FormAction }) {
  return (
    <form action={action}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="delta" value={delta} />
      <button type="submit" disabled={disabled} className={ICON_BUTTON}>
        {delta === -1 ? <ArrowUp /> : <ArrowDown />}
        <span className="sr-only">{delta === -1 ? "Monter" : "Descendre"}</span>
      </button>
    </form>
  );
}

// The projects in the order of the site, drafts included: each one's state, a
// way to reorder, and to take a published one off the site or put it back.
export function ProjectList({ rows, base, move, setHidden }: { rows: Row[]; base: string; move: FormAction; setHidden: FormAction }) {
  return (
    <ol className="divide-y divide-line border-y border-line">
      {rows.map((row, index) => (
        <li key={row.slug} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
          <div className="flex shrink-0">
            <Move slug={row.slug} delta={-1} disabled={index === 0} action={move} />
            <Move slug={row.slug} delta={1} disabled={index === rows.length - 1} action={move} />
          </div>
          <div className="min-w-0 flex-1 basis-48">
            <Link href={`${base}/projets/${row.slug}`} className="font-medium underline-offset-4 hover:underline">
              {row.name}
            </Link>
            <p className="mt-0.5 truncate text-sm text-muted">/work/{row.slug}</p>
          </div>
          <p className="flex shrink-0 items-center gap-2 text-sm sm:w-72">
            <StatusMark state={row.status.state} />
            {statusLabel(row.status)}
          </p>
          <div className="flex shrink-0 justify-end sm:w-40">
            {row.status.state === "draft" ? null : (
              <form action={setHidden}>
                <input type="hidden" name="slug" value={row.slug} />
                <input type="hidden" name="hidden" value={row.status.state === "online" ? "1" : "0"} />
                <button type="submit" className={QUIET_BUTTON}>
                  {row.status.state === "online" ? "Masquer" : "Remettre en ligne"}
                </button>
              </form>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
