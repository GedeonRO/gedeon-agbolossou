"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Dictionary } from "@/content/dictionary";
import { site } from "@/content/site";
import { LOCALE_COOKIE, locales, type Locale } from "@/lib/i18n";
import { ArrowUpRight } from "./icons";

type NavProps = { lang: Locale; t: Dictionary["nav"] };

export function Nav({ lang, t }: NavProps) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = [
    { href: `/${lang}#work`, label: t.work },
    { href: `/${lang}#about`, label: t.about },
    { href: `/${lang}#expertise`, label: t.expertise },
    { href: `/${lang}#stack`, label: t.stack },
  ];

  // Same page in the other language: swap the leading /fr or /en segment.
  const localeHref = (target: Locale) => pathname.replace(/^\/(fr|en)(?=\/|$)/, `/${target}`);

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-4">
      <nav
        aria-label="Navigation"
        className={`flex w-full max-w-6xl items-center justify-between gap-4 rounded-full border px-3 py-2 transition-all duration-500 ease-out-expo ${
          scrolled
            ? "border-line bg-ink/70 shadow-[0_8px_40px_-12px_rgb(0_0_0/0.8)] backdrop-blur-xl"
            : "border-transparent bg-transparent"
        }`}
      >
        <Link href={`/${lang}`} className="group flex items-center gap-3 rounded-full pr-2">
          <span aria-hidden="true" className="relative grid size-9 place-items-center overflow-hidden rounded-full bg-fg font-display text-sm font-bold text-ink">
            <span className="absolute inset-0 bg-[conic-gradient(from_180deg,var(--color-acid),var(--color-cyan),var(--color-violet),var(--color-rose),var(--color-acid))] opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
            <span className="relative">{site.initials}</span>
          </span>
          <span className="sr-only font-display text-sm font-semibold tracking-tight sm:not-sr-only">{site.name}</span>
        </Link>

        <ul className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="rounded-full px-4 py-2 text-sm text-muted transition-colors hover:bg-white/5 hover:text-fg"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <div className="flex rounded-full border border-line p-0.5 font-mono text-xs" role="group" aria-label="Language">
            {locales.map((locale) => (
              <Link
                key={locale}
                href={localeHref(locale)}
                hrefLang={locale}
                aria-current={locale === lang ? "true" : undefined}
                data-track={locale === lang ? undefined : "lang_switch"}
                data-track-to={locale === lang ? undefined : locale}
                onClick={() => {
                  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
                }}
                className={`rounded-full px-2.5 py-1.5 uppercase transition-colors ${
                  locale === lang ? "bg-white/10 text-fg" : "text-dim hover:text-fg"
                }`}
              >
                {locale}
                {locale === lang ? null : <span className="sr-only"> — {t.switchTo}</span>}
              </Link>
            ))}
          </div>
          <Link
            href={`/${lang}#contact`}
            className="group flex items-center gap-1.5 rounded-full bg-acid px-4 py-2 text-sm font-medium text-ink transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            <span className="hidden sm:inline">{t.contact}</span>
            <span className="sm:hidden">Contact</span>
            <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" />
          </Link>
        </div>
      </nav>
    </header>
  );
}
