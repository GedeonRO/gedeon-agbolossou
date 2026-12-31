import { eq } from "drizzle-orm";
import { beforeEach, expect, test, vi } from "vitest";
import { projects as siteProjects } from "@/content/projects";
import type { Db } from "@/db/client";
import { projects, siteSections } from "@/db/schema";
import { createTestDb } from "@/db/testing";
import { toForm, type ProjectContent, type ProjectForm } from "./project";
import { sectionDefaults } from "./sections";
import {
  createProject,
  deleteDraft,
  discardDraft,
  findProject,
  importProjects,
  listProjects,
  moveProject,
  onlineProjects,
  onlineSlugs,
  projectNames,
  projectStatus,
  publishProject,
  readSections,
  resetSection,
  saveDraft,
  saveSection,
  setHidden,
} from "./store";

const NOW = new Date("2026-12-30T10:00:00Z");

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
});

const formOf = (slug: string): ProjectForm => {
  const found = siteProjects.find((project) => project.slug === slug);
  if (!found) throw new Error(`no project ${slug}`);
  return toForm(structuredClone(found));
};
const slugs = async () => (await listProjects(db)).map((row) => row.slug);
const statusOf = async (slug: string) => {
  const row = await findProject(db, slug);
  return row ? projectStatus(row) : null;
};
const withSummary = (slug: string, summary: string): ProjectForm => {
  const form = formOf(slug);
  (form.text.fr as Record<string, unknown>).summary = summary;
  return form;
};

test("importing creates every project online, in order, once", async () => {
  expect(await importProjects(db, siteProjects)).toBe(siteProjects.length);

  const rows = await listProjects(db);
  expect(rows.map((row) => row.slug)).toEqual(siteProjects.map((project) => project.slug));
  expect(rows.map((row) => row.position)).toEqual(siteProjects.map((_, index) => index));
  for (const row of rows) expect(projectStatus(row)).toEqual({ state: "online", changed: false });

  expect(await importProjects(db, siteProjects)).toBe(0);
  expect(await slugs()).toHaveLength(siteProjects.length);
});

test("a published project read back from the database has no pending changes", async () => {
  await createProject(db, { name: "Boble", slug: "boble-2" });
  expect(await saveDraft(db, "boble-2", formOf("boble"))).toEqual({ ok: true, slug: "boble-2" });
  expect(await publishProject(db, "boble-2", NOW)).toEqual({ ok: true });

  expect(await statusOf("boble-2")).toEqual({ state: "online", changed: false });
  expect((await findProject(db, "boble-2"))?.publishedAt).toEqual(NOW);
});

test("a new project is a draft at the end of the list", async () => {
  await importProjects(db, siteProjects);
  expect(await createProject(db, { name: "  Nouveau projet ", slug: "nouveau" })).toEqual({ ok: true });

  const rows = await listProjects(db);
  const last = rows.at(-1);
  expect(last?.slug).toBe("nouveau");
  expect(last?.draft.name).toBe("Nouveau projet");
  expect(last?.published).toBeNull();
  expect(last && projectStatus(last)).toEqual({ state: "draft", changed: false });
  expect(await onlineSlugs(db)).not.toContain("nouveau");
});

test("a taken or malformed address or an empty name is refused", async () => {
  await importProjects(db, siteProjects);
  expect(await createProject(db, { name: "X", slug: "A" })).toEqual({ ok: false, error: "slug" });
  expect(await createProject(db, { name: "X", slug: "a" })).toEqual({ ok: false, error: "slug" });
  expect(await createProject(db, { name: "X", slug: "boble" })).toEqual({ ok: false, error: "taken" });
  expect(await createProject(db, { name: "  ", slug: "ok-ok" })).toEqual({ ok: false, error: "name" });
  expect(await createProject(db, { name: "x".repeat(61), slug: "ok-ok" })).toEqual({ ok: false, error: "name" });
  expect(await slugs()).toHaveLength(siteProjects.length);
});

test("publishing an incomplete draft changes nothing and lists what is missing", async () => {
  await createProject(db, { name: "Vide", slug: "vide" });

  const result = await publishProject(db, "vide", NOW);
  expect(result.ok).toBe(false);
  expect("errors" in result ? result.errors : []).toContainEqual({ path: "tagline", lang: "fr", message: "À remplir" });
  expect(await statusOf("vide")).toEqual({ state: "draft", changed: false });
  expect(await publishProject(db, "absent", NOW)).toEqual({ ok: false, error: "missing" });
});

test("editing an online project leaves the published version alone until published", async () => {
  await importProjects(db, siteProjects);
  const before = siteProjects.find((project) => project.slug === "boble")?.summary.fr;

  await saveDraft(db, "boble", withSummary("boble", "Nouveau résumé"));
  expect(await statusOf("boble")).toEqual({ state: "online", changed: true });
  expect((await onlineProjects(db))?.find((project) => project.slug === "boble")?.summary.fr).toBe(before);

  await discardDraft(db, "boble");
  expect(await statusOf("boble")).toEqual({ state: "online", changed: false });

  await saveDraft(db, "boble", withSummary("boble", "Nouveau résumé"));
  await publishProject(db, "boble", NOW);
  expect((await onlineProjects(db))?.find((project) => project.slug === "boble")?.summary.fr).toBe("Nouveau résumé");
});

test("a malformed draft is refused and the stored draft stays", async () => {
  await importProjects(db, siteProjects);
  const form = formOf("boble");
  (form.text.fr as Record<string, unknown>).accentA = "red";

  const result = await saveDraft(db, "boble", form);
  expect(result.ok).toBe(false);
  expect("errors" in result ? result.errors[0].path : null).toBe("accentA");
  expect(await statusOf("boble")).toEqual({ state: "online", changed: false });
  expect(await saveDraft(db, "absent", form)).toEqual({ ok: false, error: "missing" });
});

test("the address can change only before the first publication", async () => {
  await importProjects(db, siteProjects);
  await createProject(db, { name: "Neuf", slug: "neuf" });

  expect(await saveDraft(db, "neuf", formOf("kory"), "A B")).toEqual({ ok: false, error: "slug" });
  expect(await saveDraft(db, "neuf", formOf("kory"), "boble")).toEqual({ ok: false, error: "taken" });
  expect(await saveDraft(db, "neuf", formOf("kory"), "neuf-bis")).toEqual({ ok: true, slug: "neuf-bis" });
  expect(await findProject(db, "neuf")).toBeNull();
  expect((await findProject(db, "neuf-bis"))?.draft.name).toBe("Kory");

  await publishProject(db, "neuf-bis", NOW);
  expect(await saveDraft(db, "neuf-bis", formOf("kory"), "autre")).toEqual({ ok: false, error: "fixed" });
  expect(await saveDraft(db, "neuf-bis", formOf("kory"), "neuf-bis")).toEqual({ ok: true, slug: "neuf-bis" });
});

test("hiding removes a project from the site and publishing does not bring it back", async () => {
  await importProjects(db, siteProjects);

  await setHidden(db, "kory", true);
  expect(await statusOf("kory")).toEqual({ state: "hidden", changed: false });
  expect(await onlineSlugs(db)).not.toContain("kory");
  expect((await onlineProjects(db))?.map((project) => project.slug)).not.toContain("kory");

  await saveDraft(db, "kory", withSummary("kory", "Autre"));
  await publishProject(db, "kory", NOW);
  expect(await statusOf("kory")).toEqual({ state: "hidden", changed: false });
  expect(await onlineSlugs(db)).not.toContain("kory");

  await setHidden(db, "kory", false);
  expect(await onlineSlugs(db)).toContain("kory");
});

test("a draft cannot be hidden", async () => {
  await createProject(db, { name: "Neuf", slug: "neuf" });
  await setHidden(db, "neuf", true);
  expect(await statusOf("neuf")).toEqual({ state: "draft", changed: false });
});

test("moving swaps two neighbours and stops at the ends", async () => {
  await importProjects(db, siteProjects);
  const [first, second, ...rest] = siteProjects.map((project) => project.slug);

  await moveProject(db, second, -1);
  expect(await slugs()).toEqual([second, first, ...rest]);
  expect(await onlineSlugs(db)).toEqual([second, first, ...rest]);

  await moveProject(db, second, -1);
  expect(await slugs()).toEqual([second, first, ...rest]);

  const last = rest.at(-1) ?? "";
  await moveProject(db, last, 1);
  expect(await slugs()).toEqual([second, first, ...rest]);

  await moveProject(db, second, 1);
  expect(await slugs()).toEqual([first, second, ...rest]);
});

test("only a never-published project can be deleted", async () => {
  await importProjects(db, siteProjects);
  await createProject(db, { name: "Neuf", slug: "neuf" });

  expect(await deleteDraft(db, "boble")).toBe(false);
  expect(await deleteDraft(db, "neuf")).toBe(true);
  expect(await deleteDraft(db, "neuf")).toBe(false);
  expect(await slugs()).toEqual(siteProjects.map((project) => project.slug));
});

test("onlineProjects is null until something is imported", async () => {
  expect(await onlineProjects(db)).toBeNull();
  expect(await onlineSlugs(db)).toBeNull();

  await createProject(db, { name: "Neuf", slug: "neuf" });
  expect(await onlineProjects(db)).toEqual([]);
  expect(await onlineSlugs(db)).toEqual([]);
});

test("a stored project that breaks the rules is left out", async () => {
  await importProjects(db, siteProjects);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await db
    .update(projects)
    .set({ published: { name: 1 } as unknown as ProjectContent })
    .where(eq(projects.slug, "kory"));

  const online = await onlineProjects(db);
  expect(online?.map((project) => project.slug)).toEqual(
    siteProjects.map((project) => project.slug).filter((slug) => slug !== "kory"),
  );
  expect(log).toHaveBeenCalledWith("content", "project", "kory");
  log.mockRestore();
});

test("online projects carry their address and come out as the site's own type", async () => {
  await importProjects(db, siteProjects);
  expect(await onlineProjects(db)).toEqual(siteProjects);
});

test("names cover hidden projects and drafts", async () => {
  await importProjects(db, siteProjects);
  await setHidden(db, "kory", true);
  await createProject(db, { name: "Brouillon", slug: "brouillon" });
  await saveDraft(db, "boble", { ...formOf("boble"), text: { ...formOf("boble").text, fr: { ...(formOf("boble").text.fr as object), name: "Boble 2" } } });

  const names = await projectNames(db);
  expect(names.get("kory")).toBe("Kory");
  expect(names.get("brouillon")).toBe("Brouillon");
  // The published name, not the draft's.
  expect(names.get("boble")).toBe("Boble");
});

test("a section is saved, read back and reset", async () => {
  const hero = sectionDefaults("hero");
  (hero.fr as Record<string, unknown>).intro = "Nouvelle intro";

  expect((await saveSection(db, "hero", hero)).ok).toBe(true);
  expect(await readSections(db)).toEqual({ hero });

  (hero.fr as Record<string, unknown>).intro = "Encore";
  await saveSection(db, "hero", hero);
  expect(((await readSections(db)).hero as typeof hero).fr).toMatchObject({ intro: "Encore" });

  await resetSection(db, "hero");
  expect(await readSections(db)).toEqual({});
});

test("an invalid section is refused and not stored", async () => {
  const contact = sectionDefaults("contact");
  (contact.en as Record<string, unknown>).body = "";

  const result = await saveSection(db, "contact", contact);
  expect(result.ok ? [] : result.errors).toEqual([{ path: "body", lang: "en", message: "À remplir" }]);
  expect(await db.select().from(siteSections)).toEqual([]);
});

test("a section stored under an unknown name is ignored", async () => {
  await db.insert(siteSections).values({ section: "constructor", content: {} });
  expect(await readSections(db)).toEqual({});
});
