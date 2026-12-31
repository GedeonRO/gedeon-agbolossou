import { expect, test, vi } from "vitest";
import { dictionary } from "@/content/dictionary";
import {
  buildDictionary,
  isSectionKey,
  parseSection,
  SECTION_KEYS,
  sectionDefaults,
  SECTIONS,
  type SectionKey,
} from "./sections";
import type { Pair } from "./shape";

type Fields = Record<string, unknown>;
const fields = (pair: Pair) => ({ fr: pair.fr as Fields, en: pair.en as Fields });

// The defaults of a section with some fields replaced, per language.
const edited = (key: SectionKey, fr: Fields, en: Fields) => {
  const base = fields(sectionDefaults(key));
  return { fr: { ...base.fr, ...fr }, en: { ...base.en, ...en } };
};

test("every section has a title and its defaults pass their own rules", () => {
  for (const key of SECTION_KEYS) {
    expect(SECTIONS[key].title).not.toBe("");
    const result = parseSection(key, sectionDefaults(key));
    expect(result.ok ? [] : result.errors, key).toEqual([]);
  }
});

test("without overrides the dictionary is the code's, with the project line generated", () => {
  for (const lang of ["fr", "en"] as const) {
    const built = buildDictionary(lang, {}, ["a", "b"]);
    const base = dictionary[lang];

    expect(built.hero).toEqual(base.hero);
    expect(built.about).toEqual(base.about);
    expect(built.stats).toEqual(base.stats);
    expect(built.stack).toEqual(base.stack);
    expect(built.nav).toEqual(base.nav);
    expect(built.terminal.title).toBe(base.terminal.title);
    expect(built.terminal.lines).toHaveLength(base.terminal.lines.length);
    expect(built.terminal.lines.slice(0, -1)).toEqual(base.terminal.lines.slice(0, -1));
    expect(built.terminal.lines.at(-1)).toEqual({ cmd: base.terminal.lines.at(-1)?.cmd, out: ["a/ b/"] });
  }
});

test("an override replaces the editable fields and keeps the labels", () => {
  const overrides = { hero: edited("hero", { intro: "Nouvelle intro" }, { intro: "New intro" }) };

  const fr = buildDictionary("fr", overrides, []);
  expect(fr.hero.intro).toBe("Nouvelle intro");
  expect(fr.hero.titleBefore).toBe(dictionary.fr.hero.titleBefore);
  expect(fr.hero.primary).toBe(dictionary.fr.hero.primary);

  const en = buildDictionary("en", overrides, []);
  expect(en.hero.intro).toBe("New intro");
  expect(en.hero.primary).toBe(dictionary.en.hero.primary);
});

test("stats are replaced as a whole", () => {
  const items = (suffix: string) => [1, 2, 3, 4].map((n) => ({ value: `${n}`, label: `${suffix} ${n}` }));
  const built = buildDictionary("en", { stats: { fr: { items: items("chiffre") }, en: { items: items("figure") } } }, []);
  expect(built.stats).toEqual(items("figure"));
});

test("an empty badge is allowed", () => {
  const result = parseSection("hero", edited("hero", { status: "" }, { status: "" }));
  expect(result.ok).toBe(true);
  expect(buildDictionary("fr", { hero: edited("hero", { status: "" }, { status: "" }) }, []).hero.status).toBe("");
});

test("an invalid override is ignored and reported", () => {
  const three = [1, 2, 3].map((n) => ({ value: `${n}`, label: `x ${n}` }));
  const onInvalid = vi.fn();

  const built = buildDictionary("fr", { stats: { fr: { items: three }, en: { items: three } } }, [], onInvalid);

  expect(built.stats).toEqual(dictionary.fr.stats);
  expect(onInvalid).toHaveBeenCalledWith("stats");
});

test("a half-translated section is refused with the field and the language", () => {
  const result = parseSection("contact", edited("contact", {}, { body: "" }));
  expect(result.ok ? [] : result.errors).toEqual([{ path: "body", lang: "en", message: "À remplir" }]);
});

test("a stack name without English uses the French one", () => {
  const groups = (items: string[]) => [{ label: "Outils", items }];
  const built = buildDictionary(
    "en",
    { stack: edited("stack", { groups: groups(["React", "Extensions Chrome"]) }, { groups: groups(["", "Chrome extensions"]) }) },
    [],
  );
  expect(built.stack.groups).toEqual([{ label: "Outils", items: ["React", "Chrome extensions"] }]);
});

test("the terminal's own lines can be edited, the project line stays generated", () => {
  const lines = (out: string) => [{ cmd: "whoami", out: [out] }];
  const built = buildDictionary("fr", { terminal: { fr: { lines: lines("moi") }, en: { lines: lines("me") } } }, ["kory"]);
  expect(built.terminal.lines).toEqual([
    { cmd: "whoami", out: ["moi"] },
    { cmd: dictionary.fr.terminal.lines.at(-1)?.cmd, out: ["kory/"] },
  ]);
});

test("only the nine sections are section keys", () => {
  expect(SECTION_KEYS).toHaveLength(9);
  expect(isSectionKey("hero")).toBe(true);
  expect(isSectionKey("constructor")).toBe(false);
  expect(isSectionKey("nav")).toBe(false);
  expect(isSectionKey(3)).toBe(false);
});
