import { expect, test } from "vitest";
import { classifyPath, projectSlugOf } from "./page";

const online = (slug: string) => slug === "boble";

test.each([
  ["/fr", { kind: "home", lang: "fr", projectSlug: null }],
  ["/en/", { kind: "home", lang: "en", projectSlug: null }],
  ["/fr/work/boble", { kind: "project", lang: "fr", projectSlug: "boble" }],
  ["/en/work/inconnu", { kind: "other", lang: "en", projectSlug: null }],
  ["/fr/work/boble/plus", { kind: "other", lang: "fr", projectSlug: null }],
  ["/fr/ailleurs", { kind: "other", lang: "fr", projectSlug: null }],
  ["/ailleurs", { kind: "other", lang: null, projectSlug: null }],
])("classifies %s", (path, expected) => expect(classifyPath(path, online)).toEqual(expected));

test("a project page counts only when the address is online", () => {
  expect(classifyPath("/fr/work/kory", online).kind).toBe("other");
  expect(classifyPath("/fr/work/kory", () => true)).toEqual({ kind: "project", lang: "fr", projectSlug: "kory" });
});

test("the address a project path names, online or not", () => {
  expect(projectSlugOf("/fr/work/kory")).toBe("kory");
  expect(projectSlugOf("/en/work/kory/")).toBe("kory");
  expect(projectSlugOf("/fr")).toBeNull();
  expect(projectSlugOf("/fr/work")).toBeNull();
  expect(projectSlugOf("/xx/work/kory")).toBeNull();
  expect(projectSlugOf("/fr/work/kory/plus")).toBeNull();
});
