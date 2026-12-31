import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Db } from "@/db/client";
import { siteSections } from "@/db/schema";
import { createTestDb } from "@/db/testing";
import { sectionDefaults } from "@/lib/content/sections";
import { projects as codeProjects } from "@/content/projects";
import { blankProject, sameContent, toForm, type ProjectForm } from "@/lib/content/project";
import { findProject, listProjects, readSections } from "@/lib/content/store";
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

// --- Projects -------------------------------------------------------------

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};
const slugs = async () => (await listProjects(db)).map((row) => row.slug);

test("importing fills the table once and refreshes the site", async () => {
  const { importProjectsAction } = await actions();
  signIn();

  await importProjectsAction();
  expect(await slugs()).toEqual(codeProjects.map((project) => project.slug));
  expect(world.updateTag).toEqual(["site-content"]);

  await importProjectsAction();
  expect(await slugs()).toHaveLength(codeProjects.length);
});

test("a new project waits for the import, then needs a name and a free address", async () => {
  const { createProjectAction, importProjectsAction } = await actions();
  signIn();

  // A lone draft in an empty table would empty the public site.
  expect(await createProjectAction(null, form({ name: "Nouveau", slug: "nouveau" }))).toEqual({
    ok: false,
    message: "Importe d'abord les projets du site.",
  });
  expect(await slugs()).toEqual([]);

  await importProjectsAction();
  expect(await createProjectAction(null, form({ name: " ", slug: "nouveau" }))).toEqual({
    ok: false,
    message: "Donne un nom (60 caractères au plus).",
  });
  expect(await createProjectAction(null, form({ name: "Nouveau", slug: "Nouveau Projet" }))).toEqual({
    ok: false,
    message: "Adresse : minuscules, chiffres et tirets, 2 à 40 caractères.",
  });
  expect(await createProjectAction(null, form({ name: "Nouveau", slug: codeProjects[0].slug }))).toEqual({
    ok: false,
    message: "Cette adresse existe déjà.",
  });

  await expect(createProjectAction(null, form({ name: "Nouveau", slug: "nouveau" }))).rejects.toThrow(
    "REDIRECT /porte-test-123/projets/nouveau",
  );
  const created = await findProject(db, "nouveau");
  expect(created?.published).toBeNull();
  expect((await slugs()).at(-1)).toBe("nouveau");
});

test("hiding and showing a project refresh the site", async () => {
  const { importProjectsAction, setHiddenAction } = await actions();
  signIn();
  await importProjectsAction();
  const slug = codeProjects[0].slug;
  world.updateTag.length = 0;

  await setHiddenAction(form({ slug, hidden: "1" }));
  expect((await findProject(db, slug))?.hidden).toBe(true);
  expect(world.updateTag).toEqual(["site-content"]);

  await setHiddenAction(form({ slug, hidden: "0" }));
  expect((await findProject(db, slug))?.hidden).toBe(false);
  expect(world.updateTag).toEqual(["site-content", "site-content"]);
});

test("moving a project changes the order of the site", async () => {
  const { importProjectsAction, moveProjectAction } = await actions();
  signIn();
  await importProjectsAction();
  const [first, second, ...rest] = codeProjects.map((project) => project.slug);
  world.updateTag.length = 0;

  await moveProjectAction(form({ slug: second, delta: "-1" }));
  expect(await slugs()).toEqual([second, first, ...rest]);
  expect(world.updateTag).toEqual(["site-content"]);

  // Anything but one step is ignored.
  await moveProjectAction(form({ slug: second, delta: "5" }));
  expect(await slugs()).toEqual([second, first, ...rest]);
});

test("deleting removes a project that was never published, and no other", async () => {
  const { createProjectAction, deleteDraftAction, importProjectsAction } = await actions();
  signIn();
  await importProjectsAction();
  await createProjectAction(null, form({ name: "Nouveau", slug: "nouveau" })).catch(() => {});

  await expect(deleteDraftAction(form({ slug: "nouveau" }))).rejects.toThrow("REDIRECT /porte-test-123/projets");
  expect(await findProject(db, "nouveau")).toBeNull();

  const online = codeProjects[0].slug;
  await expect(deleteDraftAction(form({ slug: online }))).rejects.toThrow("REDIRECT /porte-test-123/projets");
  expect(await findProject(db, online)).not.toBeNull();
});

test("no project action writes without a session", async () => {
  const { createProjectAction, deleteDraftAction, importProjectsAction, moveProjectAction, setHiddenAction } = await actions();

  await expect(importProjectsAction()).rejects.toThrow("NOT_FOUND");
  await expect(createProjectAction(null, form({ name: "Nouveau", slug: "nouveau" }))).rejects.toThrow("NOT_FOUND");
  await expect(moveProjectAction(form({ slug: "boble", delta: "1" }))).rejects.toThrow("NOT_FOUND");
  await expect(setHiddenAction(form({ slug: "boble", hidden: "1" }))).rejects.toThrow("NOT_FOUND");
  await expect(deleteDraftAction(form({ slug: "boble" }))).rejects.toThrow("NOT_FOUND");

  expect(await slugs()).toEqual([]);
  expect(world.updateTag).toEqual([]);
});

// --- One project's form -----------------------------------------------------

// The form of a project written in the code: complete, so it can be published.
const completeForm = (): ProjectForm => {
  const { slug: _slug, ...content } = structuredClone(codeProjects[0]);
  void _slug;
  return toForm(content);
};
const texts = (value: ProjectForm, lang: "fr" | "en") => value.text[lang] as Record<string, unknown>;
// Signs in, imports the site's projects and starts an empty one called "nouveau".
const withDraft = async () => {
  const all = await actions();
  signIn();
  await all.importProjectsAction();
  await all.createProjectAction(null, form({ name: "Nouveau", slug: "nouveau" })).catch(() => {});
  world.updateTag.length = 0;
  return all;
};

test("saving a draft does not change the site", async () => {
  const { saveDraftAction } = await withDraft();
  const slug = codeProjects[0].slug;
  const edited = completeForm();
  texts(edited, "fr").tagline = "Nouvelle accroche";

  expect(await saveDraftAction(slug, edited)).toEqual({ ok: true, slug });

  const row = await findProject(db, slug);
  expect(row?.draft.tagline.fr).toBe("Nouvelle accroche");
  expect(row?.published?.tagline.fr).toBe(codeProjects[0].tagline.fr);
  expect(world.updateTag).toEqual([]);
});

test("a malformed draft is refused with the fields to fix", async () => {
  const { saveDraftAction } = await withDraft();
  const broken = completeForm();
  texts(broken, "fr").accentA = "rouge";

  expect(await saveDraftAction(codeProjects[0].slug, broken)).toEqual({
    ok: false,
    message: "Certains champs sont à corriger.",
    errors: [{ path: "accentA", lang: null, message: "Couleur : # suivi de 6 chiffres hexadécimaux" }],
  });
  expect(await saveDraftAction("inconnu", completeForm())).toEqual({ ok: false, message: "Ce projet n'existe plus." });
});

test("publishing a complete draft puts it online and refreshes the site", async () => {
  const { publishProjectAction } = await withDraft();

  expect(await publishProjectAction("nouveau", completeForm())).toEqual({ ok: true, slug: "nouveau" });

  const row = await findProject(db, "nouveau");
  expect(row?.published?.name).toBe(codeProjects[0].name);
  expect(row?.publishedAt).toBeInstanceOf(Date);
  expect(world.updateTag).toEqual(["site-content"]);
});

test("publishing an incomplete draft keeps the draft and lists what is missing", async () => {
  const { publishProjectAction } = await withDraft();
  const partial = toForm(blankProject("Nouveau"));
  texts(partial, "fr").tagline = "Une accroche";

  const result = await publishProjectAction("nouveau", partial);

  expect(result).toMatchObject({ ok: false, message: "Il manque des éléments pour publier." });
  const errors = result.ok ? [] : (result.errors ?? []);
  expect(errors).toContainEqual({ path: "tagline", lang: "en", message: "À remplir" });
  expect(errors).not.toContainEqual({ path: "tagline", lang: "fr", message: "À remplir" });
  expect(errors).toContainEqual({ path: "media", lang: null, message: "Ajoute une vidéo ou une image de couverture" });

  const row = await findProject(db, "nouveau");
  expect(row?.draft.tagline.fr).toBe("Une accroche");
  expect(row?.published).toBeNull();
  expect(world.updateTag).toEqual([]);
});

test("a draft's address can change, and a published project's cannot", async () => {
  const { saveDraftAction } = await withDraft();
  const draft = toForm(blankProject("Nouveau"));

  expect(await saveDraftAction("nouveau", draft, "Pas Une Adresse")).toEqual({
    ok: false,
    message: "Adresse : minuscules, chiffres et tirets, 2 à 40 caractères.",
  });
  expect(await saveDraftAction("nouveau", draft, codeProjects[1].slug)).toEqual({ ok: false, message: "Cette adresse existe déjà." });
  // The form's page moves with the project.
  await expect(saveDraftAction("nouveau", draft, "renomme")).rejects.toThrow("REDIRECT /porte-test-123/projets/renomme");
  expect(await findProject(db, "nouveau")).toBeNull();
  expect(await findProject(db, "renomme")).not.toBeNull();

  expect(await saveDraftAction(codeProjects[0].slug, completeForm(), "autre-adresse")).toEqual({
    ok: false,
    message: "L'adresse d'un projet publié ne change plus.",
  });
  expect(await findProject(db, "autre-adresse")).toBeNull();
});

test("discarding the changes restores the published version", async () => {
  const { discardDraftAction, saveDraftAction } = await withDraft();
  const slug = codeProjects[0].slug;
  const edited = completeForm();
  texts(edited, "en").summary = "Changed";
  await saveDraftAction(slug, edited);

  expect(await discardDraftAction(slug)).toEqual({ ok: true, slug });

  const row = await findProject(db, slug);
  expect(sameContent(row?.draft, row?.published)).toBe(true);
  expect(world.updateTag).toEqual([]);
});

test("no form action writes without a session", async () => {
  const { discardDraftAction, publishProjectAction, saveDraftAction } = await withDraft();
  world.cookies.clear();
  const slug = codeProjects[0].slug;
  const edited = completeForm();
  texts(edited, "fr").tagline = "Piraté";

  await expect(saveDraftAction(slug, edited)).rejects.toThrow("NOT_FOUND");
  await expect(publishProjectAction(slug, edited)).rejects.toThrow("NOT_FOUND");
  await expect(discardDraftAction(slug)).rejects.toThrow("NOT_FOUND");

  expect((await findProject(db, slug))?.draft.tagline.fr).toBe(codeProjects[0].tagline.fr);
  expect(world.updateTag).toEqual([]);
});
