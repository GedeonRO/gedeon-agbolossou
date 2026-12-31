import { beforeEach, expect, test, vi } from "vitest";
import { dictionary } from "@/content/dictionary";
import { projects as siteProjects } from "@/content/projects";
import type { Db } from "@/db/client";
import { createTestDb } from "@/db/testing";
import { codeContent, loadContent, resolveContent } from "./load";
import { sectionDefaults } from "./sections";
import { createProject, importProjects, moveProject, saveSection, setHidden } from "./store";

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
});

const siteSlugs = siteProjects.map((project) => project.slug);
const lastLine = (content: Awaited<ReturnType<typeof loadContent>>, lang: "fr" | "en") =>
  content.dictionary[lang].terminal.lines.at(-1)?.out;

test("the code's content is the site as it was written", () => {
  const content = codeContent();
  expect(content.projects).toEqual(siteProjects);
  expect(content.dictionary.fr).toEqual(dictionary.fr);
  expect(content.dictionary.en).toEqual(dictionary.en);
});

test("without a database the content is the code's", async () => {
  expect(await resolveContent(null)).toEqual({ content: codeContent(), fresh: true });
});

test("before the import the projects are the code's and saved texts already apply", async () => {
  const hero = sectionDefaults("hero");
  (hero.en as Record<string, unknown>).intro = "New intro";
  await saveSection(db, "hero", hero);
  await createProject(db, { name: "Brouillon", slug: "brouillon" });

  const content = await loadContent(db);

  // A draft alone is not an import: the table has rows, so the database decides.
  expect(content.projects).toEqual([]);
  expect(content.dictionary.en.hero.intro).toBe("New intro");
  expect(content.dictionary.fr.hero.intro).toBe(dictionary.fr.hero.intro);
});

test("with an empty table the projects are the code's", async () => {
  const content = await loadContent(db);
  expect(content.projects).toEqual(siteProjects);
  expect(lastLine(content, "fr")).toEqual([siteSlugs.map((slug) => `${slug}/`).join(" ")]);
});

test("after the import the database decides: order, hidden projects", async () => {
  await importProjects(db, siteProjects);
  await setHidden(db, "kory", true);
  await moveProject(db, "blacklines", -1);
  await moveProject(db, "blacklines", -1);

  const content = await loadContent(db);
  const expected = ["blacklines", ...siteSlugs.filter((slug) => slug !== "kory" && slug !== "blacklines")];

  expect(content.projects.map((project) => project.slug)).toEqual(expected);
  // The terminal lists the projects that are online, in both languages.
  expect(lastLine(content, "fr")).toEqual([expected.map((slug) => `${slug}/`).join(" ")]);
  expect(lastLine(content, "en")).toEqual(lastLine(content, "fr"));
});

test("a stored section that breaks the rules is left out and reported", async () => {
  const { siteSections } = await import("@/db/schema");
  await db.insert(siteSections).values({ section: "stats", content: { fr: { items: [] }, en: { items: [] } } });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});

  const content = await loadContent(db);

  expect(content.dictionary.fr.stats).toEqual(dictionary.fr.stats);
  expect(log).toHaveBeenCalledWith("content", "section", "stats");
  log.mockRestore();
});

test("a database that fails gives the code's content and says so", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const failure = Object.assign(new Error("connect ECONNREFUSED postgres://user:secret@host/db"), { code: "ECONNREFUSED" });
  const broken = {
    select: () => {
      throw failure;
    },
  } as unknown as Db;

  const resolved = await resolveContent(broken);

  expect(resolved.fresh).toBe(false);
  expect(resolved.content).toEqual(codeContent());
  // The error's code, never its message: it can carry the database address.
  expect(log).toHaveBeenCalledWith("content", "ECONNREFUSED");
  expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  log.mockRestore();
});

test("a missing table is reported by the database's own code", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const cause = Object.assign(new Error('relation "projects" does not exist'), { code: "42P01" });
  const broken = {
    select: () => {
      throw new Error("Failed query: select …", { cause });
    },
  } as unknown as Db;

  expect((await resolveContent(broken)).fresh).toBe(false);
  expect(log).toHaveBeenCalledWith("content", "42P01");
  log.mockRestore();
});

test("a database that answers is fresh", async () => {
  await importProjects(db, siteProjects);
  const resolved = await resolveContent(db);
  expect(resolved.fresh).toBe(true);
  expect(resolved.content.projects).toEqual(siteProjects);
});
