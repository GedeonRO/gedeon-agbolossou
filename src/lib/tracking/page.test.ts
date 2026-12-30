import { expect, test } from "vitest";
import { classifyPath } from "./page";

test.each([
  ["/fr", { kind: "home", lang: "fr", projectSlug: null }],
  ["/en/", { kind: "home", lang: "en", projectSlug: null }],
  ["/fr/work/boble", { kind: "project", lang: "fr", projectSlug: "boble" }],
  ["/en/work/inconnu", { kind: "other", lang: "en", projectSlug: null }],
  ["/fr/ailleurs", { kind: "other", lang: "fr", projectSlug: null }],
  ["/ailleurs", { kind: "other", lang: null, projectSlug: null }],
])("classifies %s", (path, expected) => expect(classifyPath(path)).toEqual(expected));
