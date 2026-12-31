import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { projects } from "@/content/projects";
import { getDb } from "@/db/client";
import { ADMIN_SEGMENT, adminPath } from "@/lib/admin/config";
import { SESSION_COOKIE, sessionKey, verifySessionToken } from "@/lib/admin/session";
import { SLUG_PATTERN } from "@/lib/content/project";
import { createSlugGate } from "@/lib/content/slug-gate";
import { onlineSlugs } from "@/lib/content/store";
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

// Which project pages exist. Projects are published from the admin, so the
// list comes from the database, kept in memory and renewed in the background;
// without a database, or before anything is imported, it is the code's.
const caseStudies = createSlugGate({
  load: async () => {
    const db = getDb();
    return db ? onlineSlugs(db) : null;
  },
  fallback: projects.map((project) => project.slug),
  pattern: SLUG_PATTERN,
});

// The admin's sign-in page, under the secret path.
const SIGN_IN = "connexion";

export async function proxy(request: NextRequest, event?: Pick<NextFetchEvent, "waitUntil">) {
  const { pathname } = request.nextUrl;
  const [, first = "", ...rest] = pathname.split("/");

  // The admin's own folder is never served directly: it answers like any
  // missing page, in every form Next gives a route ("backoffice.rsc" is its
  // data, "backoffice.segments/…" its prefetched parts).
  if (first === ADMIN_SEGMENT || first.startsWith(`${ADMIN_SEGMENT}.`)) {
    request.nextUrl.pathname = `/${defaultLocale}/not-found`;
    return NextResponse.rewrite(request.nextUrl);
  }

  // The admin lives behind a secret first segment that only the environment knows.
  if (first !== "" && first === adminPath()) {
    // Only here is it known that the visitor already has the address, so only
    // here are they sent to the sign-in page. The pages themselves answer a
    // request without a session as missing.
    const { APP_SECRET, ADMIN_PASSWORD } = process.env;
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const signedIn = verifySessionToken(token, sessionKey({ APP_SECRET, ADMIN_PASSWORD }), new Date());
    const onSignIn = rest.length === 1 && rest[0] === SIGN_IN;

    let response: NextResponse;
    if (signedIn || onSignIn) {
      request.nextUrl.pathname = ["", ADMIN_SEGMENT, ...rest].join("/");
      response = NextResponse.rewrite(request.nextUrl);
    } else {
      const signIn = request.nextUrl.clone();
      signIn.pathname = `/${first}/${SIGN_IN}`;
      signIn.search = "";
      response = NextResponse.redirect(signIn);
    }
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  // Unknown case studies would otherwise stream with a 200 status (the page is
  // partially prerendered), so send them to the catch-all, which answers 404.
  const caseStudy = pathname.match(/^\/(fr|en)\/work\/([^/]+)\/?$/);
  if (caseStudy && !(await caseStudies.has(caseStudy[2], (work) => event?.waitUntil(work)))) {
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
  // The admin's internal folder is listed on its own so that no form of it
  // skips the proxy, not even a path with a dot.
  matcher: ["/((?!_next|api|fr(?:/|$)|en(?:/|$)|.*\\..*).*)", "/:lang(fr|en)/work/:slug*", "/(backoffice.*)"],
};
