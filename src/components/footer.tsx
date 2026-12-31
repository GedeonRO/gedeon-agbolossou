import { cacheLife } from "next/cache";
import type { Dictionary } from "@/content/dictionary";
import { site } from "@/content/site";
import { ArrowUp } from "./icons";

// Cached at build time; Cache Components forbids reading the clock while
// prerendering. Kept for days: a page is renewed as often as its shortest-lived
// part, and every renewal reads the site's content again.
async function currentYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export async function Footer({ t }: { t: Dictionary["footer"] }) {
  const year = await currentYear();
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 text-sm text-dim sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          © {year} {site.name}. {t.rights} {t.audience}
        </p>
        <p className="font-mono text-xs">
          {t.built} <span className="text-muted">{site.name}</span> · Next.js · Tailwind · Motion
        </p>
        <a href="#top" className="group flex items-center gap-2 transition-colors hover:text-fg">
          {t.top}
          <span className="grid size-8 place-items-center rounded-full border border-line transition-transform duration-300 group-hover:-translate-y-0.5">
            <ArrowUp className="size-3.5" />
          </span>
        </a>
      </div>
    </footer>
  );
}
