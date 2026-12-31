import { NextRequest } from "next/server";
import {
  getRedirectUrl,
  getRewrittenUrl,
  isRewrite,
  unstable_doesMiddlewareMatch,
} from "next/experimental/testing/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createSessionToken, SESSION_COOKIE, sessionKey } from "@/lib/admin/session";
import { config, proxy } from "./proxy";

const env = { APP_SECRET: "test-secret-0123456789abcdef0123456789abcdef", ADMIN_PASSWORD: "correct horse" };
const run = (path: string, headers: Record<string, string> = {}) =>
  proxy(new NextRequest(`https://gedeon.example${path}`, { headers }));
// A request that carries a session signed at `at`.
const signedIn = (at = new Date()) => ({ cookie: `${SESSION_COOKIE}=${createSessionToken(sessionKey(env)!, at)}` });

beforeEach(() => {
  vi.stubEnv("ADMIN_PATH", "porte-test-123");
  vi.stubEnv("APP_SECRET", env.APP_SECRET);
  vi.stubEnv("ADMIN_PASSWORD", env.ADMIN_PASSWORD);
});
afterEach(() => vi.unstubAllEnvs());

test("the secret path reaches the admin when signed in", async () => {
  const response = (await run("/porte-test-123/visites?p=7d", signedIn()))!;
  expect(isRewrite(response)).toBe(true);
  expect(getRewrittenUrl(response)).toBe("https://gedeon.example/backoffice/visites?p=7d");
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(getRewrittenUrl((await run("/porte-test-123", signedIn()))!)).toBe("https://gedeon.example/backoffice");
});

test("the sign-in page is served without a session", async () => {
  const response = (await run("/porte-test-123/connexion"))!;
  expect(getRewrittenUrl(response)).toBe("https://gedeon.example/backoffice/connexion");
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
});

// The pages behind never send anyone to the sign-in page themselves: only a
// request that arrived on the secret path may learn where it is.
test("without a valid session the secret path leads to the sign-in page", async () => {
  const response = (await run("/porte-test-123/visites?p=7d"))!;
  expect(getRedirectUrl(response)).toBe("https://gedeon.example/porte-test-123/connexion");
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  expect(response.headers.get("cache-control")).toBe("private, no-store");

  const login = "https://gedeon.example/porte-test-123/connexion";
  expect(getRedirectUrl((await run("/porte-test-123"))!)).toBe(login);
  expect(getRedirectUrl((await run("/porte-test-123/liens", { cookie: `${SESSION_COOKIE}=9999999999.forged` }))!)).toBe(login);
  const expired = signedIn(new Date(Date.now() - 31 * 24 * 60 * 60 * 1000));
  expect(getRedirectUrl((await run("/porte-test-123/visites/abc", expired))!)).toBe(login);
  // A deeper path that merely starts like the sign-in page is not the sign-in page.
  expect(getRedirectUrl((await run("/porte-test-123/connexion/autre"))!)).toBe(login);
});

test("the internal path answers like a missing page", async () => {
  for (const path of ["/backoffice", "/backoffice/visites", "/backoffice/connexion"])
    expect(getRewrittenUrl((await run(path))!)).toBe("https://gedeon.example/fr/not-found");
  // Signed in or not: the internal path is not an address of the site.
  expect(getRewrittenUrl((await run("/backoffice/visites", signedIn()))!)).toBe("https://gedeon.example/fr/not-found");
});

// Paths with a dot skip the proxy on the rest of the site (they are files).
// Under the internal folder they would reach the admin pages directly.
test("the internal path stays closed for paths with a dot and for data requests", async () => {
  const paths = [
    "/backoffice/visites/a.b",
    "/backoffice/visites/a.b.rsc",
    "/backoffice.rsc",
    "/backoffice/connexion.rsc",
    "/backoffice/liens.segments/_tree.segment.rsc",
    "/backoffice.segments/_tree.segment.rsc",
  ];
  for (const path of paths) {
    expect(unstable_doesMiddlewareMatch({ config, url: path }), path).toBe(true);
    expect(getRewrittenUrl((await run(path))!), path).toBe("https://gedeon.example/fr/not-found");
  }
  // Files of the public site still skip the proxy.
  expect(unstable_doesMiddlewareMatch({ config, url: "/cv/gedeon.pdf" })).toBe(false);
  expect(unstable_doesMiddlewareMatch({ config, url: "/projects/boble/cover.jpg" })).toBe(false);
});

test("without a configured path the admin does not exist", async () => {
  vi.stubEnv("ADMIN_PATH", "");
  expect(getRedirectUrl((await run("/porte-test-123"))!)).toBe("https://gedeon.example/fr/porte-test-123");
  expect(getRewrittenUrl((await run("/backoffice"))!)).toBe("https://gedeon.example/fr/not-found");
});

test("a personalized link survives the language redirect", async () => {
  expect(getRedirectUrl((await run("/?ref=acme", { "accept-language": "en-US,en;q=0.9" }))!)).toBe(
    "https://gedeon.example/en?ref=acme",
  );
  expect(getRedirectUrl((await run("/?ref=acme&utm_source=cv"))!)).toBe("https://gedeon.example/fr?ref=acme&utm_source=cv");
});

test("existing behaviour is unchanged", async () => {
  expect(getRewrittenUrl((await run("/fr/work/inconnu"))!)).toBe("https://gedeon.example/fr/not-found");
  expect(await run("/fr/work/boble")).toBeUndefined();
});

test("the proxy sees admin paths and skips the journal", async () => {
  expect(unstable_doesMiddlewareMatch({ config, url: "/porte-test-123/visites" })).toBe(true);
  expect(unstable_doesMiddlewareMatch({ config, url: "/backoffice" })).toBe(true);
  expect(unstable_doesMiddlewareMatch({ config, url: "/api/journal" })).toBe(false);
});
