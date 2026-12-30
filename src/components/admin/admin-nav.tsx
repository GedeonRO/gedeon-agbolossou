"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { logout } from "@/lib/admin/actions";

const LINKS = [
  { segment: null, sub: "", label: "Vue d'ensemble" },
  { segment: "visites", sub: "/visites", label: "Visites" },
  { segment: "liens", sub: "/liens", label: "Liens" },
] as const;

// `base` is the admin's public address, which only the server knows.
export function AdminNav({ base }: { base: string }) {
  const active = useSelectedLayoutSegment();

  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <p className="font-display text-lg font-semibold tracking-tight">Admin</p>
        <nav aria-label="Sections de l'admin" className="flex gap-1 text-sm">
          {LINKS.map((link) => {
            const current = link.segment === active;
            return (
              <Link
                key={link.sub}
                href={base + link.sub}
                aria-current={current ? "page" : undefined}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  current ? "bg-white/10 text-fg" : "text-muted hover:text-fg"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <form action={logout} className="ml-auto">
          <button type="submit" className="rounded-md px-3 py-1.5 text-sm text-muted transition-colors hover:text-fg">
            Déconnexion
          </button>
        </form>
      </div>
    </header>
  );
}
