import Link from "next/link";
import { formatCount, formatWhen } from "@/lib/admin/labels";
import { linkUrl } from "@/lib/admin/link-code";
import type { LinkRow } from "@/lib/admin/links";
import { ArchiveLink } from "./archive-link";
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
              <ArchiveLink slug={link.slug} archive={archive} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
