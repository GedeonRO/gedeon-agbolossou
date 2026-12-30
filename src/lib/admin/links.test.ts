import { expect, test } from "vitest";
import { visits } from "@/db/schema";
import { createTestDb, visitFixture } from "@/db/testing";
import { archiveLink, createLink, linkUrl, listLinks, slugify } from "./links";

test.each([
  ["Acme, candidature dev", "acme-candidature-dev"],
  ["Société Générale — Été 2027", "societe-generale-ete-2027"],
  ["  --Hello--  ", "hello"],
  ["!!!", ""],
])("slugify(%s) → %s", (label, slug) => expect(slugify(label)).toBe(slug));

test("slugify stays within 40 characters without a trailing dash", () => {
  const slug = slugify("a".repeat(39) + " bcd");
  expect(slug).toBe("a".repeat(39));
});

test("linkUrl", () => expect(linkUrl("https://gedeon.example", "acme")).toBe("https://gedeon.example/?ref=acme"));

test("createLink validates and refuses duplicates, archived included", async () => {
  const db = await createTestDb();
  expect(await createLink(db, { label: " Acme ", slug: "acme" })).toEqual({ ok: true });
  expect(await createLink(db, { label: "", slug: "vide" })).toEqual({ ok: false, error: "label" });
  expect(await createLink(db, { label: "x".repeat(81), slug: "long" })).toEqual({ ok: false, error: "label" });
  expect(await createLink(db, { label: "Bad", slug: "Not Valid" })).toEqual({ ok: false, error: "slug" });
  await archiveLink(db, "acme");
  expect(await createLink(db, { label: "Again", slug: "acme" })).toEqual({ ok: false, error: "taken" });
});

test("listLinks counts visits and hides archived links", async () => {
  const db = await createTestDb();
  await createLink(db, { label: "Acme", slug: "acme" });
  await createLink(db, { label: "Jamais ouvert", slug: "jamais" });
  await createLink(db, { label: "Vieux", slug: "vieux" });
  await archiveLink(db, "vieux");
  await db.insert(visits).values([
    visitFixture({ ref: "acme", startedAt: new Date("2026-12-28T10:00:00Z") }),
    visitFixture({ ref: "acme", startedAt: new Date("2026-12-30T10:00:00Z") }),
  ]);
  const rows = await listLinks(db);
  expect(rows.map((row) => [row.slug, row.label, row.visits, row.lastOpenedAt])).toEqual(
    expect.arrayContaining([
      ["acme", "Acme", 2, new Date("2026-12-30T10:00:00Z")],
      ["jamais", "Jamais ouvert", 0, null],
    ]),
  );
  expect(rows).toHaveLength(2);
});
