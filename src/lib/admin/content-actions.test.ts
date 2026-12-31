import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Db } from "@/db/client";
import { siteSections } from "@/db/schema";
import { createTestDb } from "@/db/testing";
import { sectionDefaults } from "@/lib/content/sections";
import { readSections } from "@/lib/content/store";
import { createSessionToken, SESSION_COOKIE, sessionKey } from "./session";

// Next's request, cache and navigation are replaced by the smallest stand-ins,
// and the database by an in-memory one: the real session check, the real
// actions and the real queries run.
const world = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  db: null as unknown,
  updateTag: [] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  refresh: () => {},
  updateTag: (tag: string) => void world.updateTag.push(tag),
  cacheLife: () => {},
  cacheTag: () => {},
}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) => (world.cookies.has(name) ? { name, value: world.cookies.get(name)! } : undefined),
  }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock("@/db/client", () => ({ getDb: () => world.db }));

const env = { APP_SECRET: "test-secret-0123456789abcdef0123456789abcdef", ADMIN_PASSWORD: "correct horse" };
const signIn = () => world.cookies.set(SESSION_COOKIE, createSessionToken(sessionKey(env)!, new Date()));
const actions = () => import("./content-actions");

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
  world.db = db;
  world.cookies.clear();
  world.updateTag.length = 0;
  vi.stubEnv("ADMIN_PATH", "porte-test-123");
  vi.stubEnv("APP_SECRET", env.APP_SECRET);
  vi.stubEnv("ADMIN_PASSWORD", env.ADMIN_PASSWORD);
});
afterEach(() => vi.unstubAllEnvs());

const heroWith = (intro: string) => {
  const hero = sectionDefaults("hero");
  (hero.fr as Record<string, unknown>).intro = intro;
  return hero;
};

test("without a session nothing is saved or reset", async () => {
  const { saveSectionAction, resetSectionAction } = await actions();

  await expect(saveSectionAction("hero", heroWith("Piraté"))).rejects.toThrow("NOT_FOUND");
  await expect(resetSectionAction("hero")).rejects.toThrow("NOT_FOUND");

  expect(await db.select().from(siteSections)).toEqual([]);
  expect(world.updateTag).toEqual([]);
});

test("a valid section is stored and the site's cache is refreshed", async () => {
  const { saveSectionAction } = await actions();
  signIn();

  expect(await saveSectionAction("hero", heroWith("Nouvelle intro"))).toEqual({ ok: true });

  expect(await readSections(db)).toEqual({ hero: heroWith("Nouvelle intro") });
  expect(world.updateTag).toEqual(["site-content"]);
});

test("an invalid section returns its field errors and stores nothing", async () => {
  const { saveSectionAction } = await actions();
  signIn();

  const result = await saveSectionAction("hero", heroWith(""));

  expect(result).toEqual({
    ok: false,
    message: "Certains champs sont à corriger.",
    errors: [{ path: "intro", lang: "fr", message: "À remplir" }],
  });
  expect(await db.select().from(siteSections)).toEqual([]);
  expect(world.updateTag).toEqual([]);
});

test("an unknown section is refused", async () => {
  const { saveSectionAction, resetSectionAction } = await actions();
  signIn();
  for (const key of ["nav", "constructor", ""]) {
    expect(await saveSectionAction(key, {})).toEqual({ ok: false, message: "Rubrique inconnue." });
    expect(await resetSectionAction(key)).toEqual({ ok: false, message: "Rubrique inconnue." });
  }
});

test("resetting removes the stored text and refreshes the site", async () => {
  const { saveSectionAction, resetSectionAction } = await actions();
  signIn();
  await saveSectionAction("hero", heroWith("Nouvelle intro"));
  world.updateTag.length = 0;

  expect(await resetSectionAction("hero")).toEqual({ ok: true });

  expect(await readSections(db)).toEqual({});
  expect(world.updateTag).toEqual(["site-content"]);
});

test("without a database the action says so", async () => {
  const { saveSectionAction } = await actions();
  signIn();
  world.db = null;
  expect(await saveSectionAction("hero", heroWith("x"))).toEqual({ ok: false, message: "Base de données non configurée." });
});

test("a database that fails is reported without details", async () => {
  const { saveSectionAction } = await actions();
  signIn();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  world.db = {
    insert: () => {
      throw new Error("connect ECONNREFUSED");
    },
  };
  expect(await saveSectionAction("hero", heroWith("x"))).toEqual({
    ok: false,
    message: "Base de données injoignable. Réessaie dans un instant.",
  });
  log.mockRestore();
});
