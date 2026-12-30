import { NextResponse, type NextRequest } from "next/server";
import { projects } from "@/content/projects";
import { ADMIN_SEGMENT, adminPath } from "@/lib/admin/config";
import {
  defaultLocale,
  hasLocale,
  locales,
  LOCALE_COOKIE,
  type Locale,
} from "@/lib/i18n";

function preferredLocale(request: NextRequest): Locale {
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  if (saved && hasLocale(saved)) return saved;

  // "fr-FR,fr;q=0.9,en;q=0.8" -> best supported language by weight.
  const ranked = (request.headers.get("accept-language") ?? "")
    .split(",")
    .map((part) => {
      const [tag, weight] = part.trim().split(";q=");
      return { lang: tag.slice(0, 2).toLowerCase(), q: weight ? Number(weight) : 1 };
    })
    .sort((a, b) => b.q - a.q);

  const match = ranked.find((entry) => hasLocale(entry.lang));
  return match ? (match.lang as Locale) : defaultLocale;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const [, first = "", ...rest] = pathname.split("/");

  // The admin's own folder is never served directly: it answers like any missing page.
  if (first === ADMIN_SEGMENT) {
    request.nextUrl.pathname = `/${defaultLocale}/not-found`;
    return NextResponse.rewrite(request.nextUrl);
  }

  // The admin lives behind a secret first segment that only the environment knows.
  if (first !== "" && first === adminPath()) {
    request.nextUrl.pathname = ["", ADMIN_SEGMENT, ...rest].join("/");
    const response = NextResponse.rewrite(request.nextUrl);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  // Unknown case studies would otherwise stream with a 200 status (the page is
  // partially prerendered), so send them to the catch-all, which answers 404.
  const caseStudy = pathname.match(/^\/(fr|en)\/work\/([^/]+)\/?$/);
  if (caseStudy && !projects.some((project) => project.slug === caseStudy[2])) {
    request.nextUrl.pathname = `/${caseStudy[1]}/not-found`;
    return NextResponse.rewrite(request.nextUrl);
  }

  const hasPrefix = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
  if (hasPrefix) return;

  request.nextUrl.pathname = `/${preferredLocale(request)}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(request.nextUrl);
}

export const config = {
  // Paths without a locale (to redirect them) and case studies (to 404 unknown
  // slugs). Next internals, files with an extension and the localized pages
  // themselves skip the proxy and are served straight from the cache.
  matcher: ["/((?!_next|api|fr(?:/|$)|en(?:/|$)|.*\\..*).*)", "/:lang(fr|en)/work/:slug*"],
};
