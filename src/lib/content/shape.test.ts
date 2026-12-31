import { expect, test } from "vitest";
import {
  blank,
  cleanText,
  getAt,
  listInsert,
  listMove,
  listRemove,
  parsePair,
  setText,
  type ObjectShape,
  type Pair,
} from "./shape";

const person: ObjectShape = {
  type: "object",
  fields: {
    name: { type: "text", label: "Nom", max: 10, shared: true },
    bio: { type: "text", label: "Bio", max: 20 },
    site: { type: "text", label: "Site", max: 80, shared: true, format: "url", optional: true },
    tags: {
      type: "list",
      label: "Tags",
      itemLabel: "Tag",
      min: 1,
      max: 2,
      item: { type: "text", label: "Tag", max: 8, enOptional: true },
    },
  },
};

const input = () => ({
  fr: { name: "Ada", bio: "Bonjour", site: "", tags: ["un"] },
  en: { name: "x", bio: "Hello", site: "", tags: [""] },
});

const errorsOf = (value: unknown, mode: "draft" | "strict") => {
  const result = parsePair(person, value, mode);
  return result.ok ? [] : result.errors;
};

test("cleans text", () => {
  expect(cleanText("  a\u0000b\n\tc  ")).toBe("ab c");
  expect(cleanText("a\u007fb\u001fc")).toBe("abc");
  expect(cleanText(42)).toBe("");
  expect(cleanText(null)).toBe("");
});

test("a shared text is copied to English and an optional English name falls back", () => {
  const result = parsePair(person, input(), "strict");
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.value.en).toEqual({ name: "Ada", bio: "Hello", site: "", tags: ["un"] });
  expect(result.value.fr).toEqual({ name: "Ada", bio: "Bonjour", site: "", tags: ["un"] });
});

test("a draft may be incomplete", () => {
  const value = input();
  value.en.bio = "";
  value.fr.tags = [];
  value.en.tags = [];

  expect(parsePair(person, value, "draft").ok).toBe(true);
  expect(errorsOf(value, "strict")).toEqual([
    { path: "bio", lang: "en", message: "À remplir" },
    { path: "tags", lang: null, message: "Au moins 1" },
  ]);
});

test("lengths, formats and counts are refused even in a draft", () => {
  const long = input();
  long.fr.bio = "x".repeat(21);
  expect(errorsOf(long, "draft")).toEqual([{ path: "bio", lang: "fr", message: "20 caractères au plus" }]);

  for (const site of ["javascript:alert(1)", "http://a.b", "//a.b/c", "nope"]) {
    const value = input();
    value.fr.site = site;
    expect(errorsOf(value, "draft")).toEqual([
      { path: "site", lang: null, message: "Adresse commençant par https://" },
    ]);
  }

  const many = input();
  many.fr.tags = ["a", "b", "c"];
  many.en.tags = ["a", "b", "c"];
  expect(errorsOf(many, "draft")).toEqual([{ path: "tags", lang: null, message: "2 éléments au plus" }]);
});

test("a color must be a hash and six hex digits", () => {
  const shape: ObjectShape = {
    type: "object",
    fields: { accent: { type: "text", label: "Couleur", max: 7, shared: true, format: "color" } },
  };
  expect(parsePair(shape, { fr: { accent: "#8b7BFF" }, en: {} }, "strict").ok).toBe(true);
  for (const accent of ["8b7bff", "#8b7bf", "#8b7bfg", "red"]) {
    const result = parsePair(shape, { fr: { accent }, en: {} }, "draft");
    expect(result.ok ? null : result.errors[0].message).toBe("Couleur : # suivi de 6 chiffres hexadécimaux");
  }
});

test("lists of different lengths are refused", () => {
  const value = input();
  value.fr.tags = ["a", "b"];
  value.en.tags = ["a"];
  expect(errorsOf(value, "draft")).toEqual([
    { path: "tags", lang: null, message: "Les deux langues doivent avoir le même nombre d'éléments" },
  ]);
});

test("unknown keys and wrong types are dropped", () => {
  const result = parsePair(person, { fr: { name: 5, extra: 1, tags: "x" }, en: null }, "draft");
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.value.fr).toEqual({ name: "", bio: "", site: "", tags: [] });
  expect(result.value.en).toEqual({ name: "", bio: "", site: "", tags: [] });
});

test("input that is not an object is treated as blank", () => {
  for (const value of ["nope", null, undefined, 3, []]) {
    expect(parsePair(person, value, "draft").ok).toBe(true);
  }
});

test("errors inside a list name the item", () => {
  const shape: ObjectShape = {
    type: "object",
    fields: {
      steps: {
        type: "list",
        label: "Étapes",
        itemLabel: "Étape",
        min: 0,
        max: 5,
        item: { type: "object", fields: { title: { type: "text", label: "Titre", max: 10 } } },
      },
    },
  };
  const result = parsePair(
    shape,
    { fr: { steps: [{ title: "a" }, { title: "b" }] }, en: { steps: [{ title: "a" }, { title: "" }] } },
    "strict",
  );
  expect(result.ok ? [] : result.errors).toEqual([{ path: "steps.1.title", lang: "en", message: "À remplir" }]);
});

test("a blank value follows the shape", () => {
  expect(blank(person)).toEqual({ name: "", bio: "", site: "", tags: [] });
});

const pairOf = (fr: string[], en: string[]): Pair => ({ fr: { tags: fr }, en: { tags: en } });

test("list operations keep both languages in step", () => {
  const start = pairOf(["a", "b"], ["x", "y"]);

  expect(listInsert(start, ["tags"], { type: "text", label: "Tag", max: 8 })).toEqual(
    pairOf(["a", "b", ""], ["x", "y", ""]),
  );
  expect(listMove(start, ["tags"], 0, 1)).toEqual(pairOf(["b", "a"], ["y", "x"]));
  expect(listRemove(start, ["tags"], 0)).toEqual(pairOf(["b"], ["y"]));

  // Out of range: nothing moves.
  expect(listMove(start, ["tags"], 0, -1)).toEqual(start);
  expect(listMove(start, ["tags"], 1, 1)).toEqual(start);

  // The argument is never modified.
  expect(start).toEqual(pairOf(["a", "b"], ["x", "y"]));
});

test("setText writes one language or both", () => {
  const start: Pair = { fr: { steps: [{ title: "a" }] }, en: { steps: [{ title: "x" }] } };

  const one = setText(start, ["steps", 0, "title"], "en", "y");
  expect(getAt(one.en, ["steps", 0, "title"])).toBe("y");
  expect(getAt(one.fr, ["steps", 0, "title"])).toBe("a");

  const both = setText(start, ["steps", 0, "title"], "both", "z");
  expect(both).toEqual({ fr: { steps: [{ title: "z" }] }, en: { steps: [{ title: "z" }] } });
  expect(start.fr).toEqual({ steps: [{ title: "a" }] });
});
