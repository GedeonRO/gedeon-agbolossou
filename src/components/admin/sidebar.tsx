"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ComponentType, type SVGProps } from "react";
import { Activity, Close, Dashboard, Folder, LinkIcon, LogOut, Menu, Moon, PanelLeft, PenLine, Sun } from "@/components/icons";
import { currentNav, currentTheme, setNav, setTheme, subscribePrefs, type NavState, type Theme } from "@/lib/admin/prefs";

type IconType = ComponentType<SVGProps<SVGSVGElement>>;

export const NAV_ITEMS: readonly { segment: string | null; sub: string; label: string; icon: IconType }[] = [
  { segment: null, sub: "", label: "Vue d'ensemble", icon: Dashboard },
  { segment: "visites", sub: "/visites", label: "Visites", icon: Activity },
  { segment: "liens", sub: "/liens", label: "Liens", icon: LinkIcon },
  { segment: "projets", sub: "/projets", label: "Projets", icon: Folder },
  { segment: "presentation", sub: "/presentation", label: "Présentation", icon: PenLine },
];

// One row of the sidebar: an icon and its name. Reduced, the name leaves the
// screen but not the page, so it is still read out; `title` shows it on hover.
const ROW =
  "group flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm transition-colors nav-collapsed:md:justify-center nav-collapsed:md:px-0";
const NAME = "truncate nav-collapsed:md:sr-only";
const QUIET = "text-muted hover:bg-fg/5 hover:text-fg";

const serverTheme = (): Theme => "dark";
const serverNav = (): NavState => "open";

// `base` is the admin's public address, which only the server knows.
export function Sidebar({ base, logout }: { base: string; logout: () => Promise<void> }) {
  const active = useSelectedLayoutSegment();
  const theme = useSyncExternalStore(subscribePrefs, currentTheme, serverTheme);
  const nav = useSyncExternalStore(subscribePrefs, currentNav, serverNav);
  // On small screens the sidebar is a panel that opens over the page.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const collapsed = nav === "collapsed";
  const light = theme === "light";

  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-ink/90 px-4 py-3 backdrop-blur md:hidden">
        <p className="font-display text-lg font-semibold tracking-tight">Admin</p>
        <button
          type="button"
          aria-controls="admin-menu"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="flex items-center gap-2 rounded-lg border border-line-strong px-3 py-1.5 text-sm"
        >
          <Menu className="text-base" />
          Menu
        </button>
      </div>

      {open ? (
        <div aria-hidden="true" onClick={() => setOpen(false)} className="fixed inset-0 z-40 bg-black/50 md:hidden" />
      ) : null}

      <aside
        id="admin-menu"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-line bg-ink-2 transition-[width,translate] duration-200 md:z-20 md:w-60 nav-collapsed:md:w-16 ${
          open ? "" : "max-md:invisible max-md:-translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center justify-between px-4 nav-collapsed:md:justify-center nav-collapsed:md:px-0">
          <p className="font-display text-lg font-semibold tracking-tight">
            A<span className="nav-collapsed:md:sr-only">dmin</span>
          </p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid size-9 place-items-center rounded-lg text-muted hover:text-fg md:hidden"
          >
            <Close className="text-lg" />
            <span className="sr-only">Fermer le menu</span>
          </button>
        </div>

        <nav aria-label="Sections de l'admin" className="flex-1 space-y-1 overflow-y-auto px-3 py-2 nav-collapsed:md:px-2">
          {NAV_ITEMS.map((item) => {
            const current = item.segment === active;
            const ItemIcon = item.icon;
            return (
              <Link
                key={item.sub}
                href={base + item.sub}
                title={item.label}
                aria-current={current ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={`${ROW} ${current ? "bg-fg/10 font-medium text-fg" : QUIET}`}
              >
                <ItemIcon className={`shrink-0 text-lg ${current ? "text-acid" : ""}`} />
                <span className={NAME}>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-line px-3 py-3 nav-collapsed:md:px-2">
          <button
            type="button"
            aria-pressed={light}
            title="Mode clair"
            onClick={() => setTheme(light ? "dark" : "light")}
            className={`${ROW} ${QUIET}`}
          >
            {light ? <Moon className="shrink-0 text-lg" /> : <Sun className="shrink-0 text-lg" />}
            <span className={NAME}>Mode clair</span>
          </button>
          <button
            type="button"
            aria-expanded={!collapsed}
            title={collapsed ? "Agrandir le menu" : "Réduire le menu"}
            onClick={() => setNav(collapsed ? "open" : "collapsed")}
            className={`${ROW} ${QUIET} max-md:hidden`}
          >
            <PanelLeft className="shrink-0 text-lg" />
            <span className={NAME}>{collapsed ? "Agrandir le menu" : "Réduire le menu"}</span>
          </button>
          <form action={logout}>
            <button type="submit" title="Déconnexion" className={`${ROW} ${QUIET}`}>
              <LogOut className="shrink-0 text-lg" />
              <span className={NAME}>Déconnexion</span>
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
