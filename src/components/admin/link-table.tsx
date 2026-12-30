import Link from "next/link";
import { formatCount, formatWhen } from "@/lib/admin/labels";
import { linkUrl } from "@/lib/admin/link-code";
import type { LinkRow } from "@/lib/admin/links";
import { CopyButton } from "./copy-button";

// The personalized links in use: their address to copy, how often each was
// opened, and a way to archive one.
export function LinkTable({
  links,
  siteUrl,
  base,
  now,
  archive,
}: {
  links: LinkRow[];
  siteUrl: string;
  base: string;
  now: Date;
  archive: (formData: FormData) => Promise<void>;
}) {
  if (links.length === 0) {
    return <p className="text-sm text-dim">Aucun lien pour l&apos;instant. Crée le premier avec le formulaire.</p>;
  }

  return (
    <ul className="divide-y divide-line border-y border-line">
      {links.map((link) => {
        const url = linkUrl(siteUrl, link.slug);
        return (
          <li key={link.slug} className="flex flex-col gap-3 py-4 lg:flex-row lg:items-start lg:gap-8">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{link.label}</p>
              <p className="mt-0.5 text-sm break-all text-muted">{url}</p>
            </div>
            <p className="shrink-0 text-sm lg:w-56">
              {link.visits > 0 ? (
                <>
                  <Link
                    href={`${base}/visites?${new URLSearchParams({ p: "all", lien: link.slug })}`}
                    className="underline underline-offset-4 hover:text-acid"
                  >
                    {`${formatCount(link.visits)} ${link.visits > 1 ? "visites" : "visite"}`}
                  </Link>
                  {link.lastOpenedAt ? (
                    <span className="block text-muted">Dernière : {formatWhen(link.lastOpenedAt, now)}</span>
                  ) : null}
                </>
              ) : (
                <span className="text-muted">Pas encore ouvert</span>
              )}
            </p>
            <div className="flex shrink-0 items-start gap-2">
              <CopyButton text={url} />
              {/* Archiving cannot be undone from here, so it asks twice. The
                  confirmation floats over the list: opening it moves nothing. */}
              <details name="archiver" className="relative text-sm">
                <summary className="cursor-pointer rounded-md px-3 py-1.5 text-muted transition-colors hover:text-fg">
                  Archiver
                </summary>
                <form
                  action={archive}
                  className="absolute left-0 z-10 mt-2 w-60 rounded-lg border border-line-strong bg-surface p-4 lg:right-0 lg:left-auto"
                >
                  <input type="hidden" name="slug" value={link.slug} />
                  <p className="text-muted">
                    Le lien quitte cette liste. Ses visites restent, et son code ne pourra plus resservir.
                  </p>
                  <button
                    type="submit"
                    className="mt-3 rounded-md border border-rose/50 px-3 py-1.5 text-rose transition-colors hover:bg-rose/10"
                  >
                    Confirmer l&apos;archivage
                  </button>
                </form>
              </details>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
