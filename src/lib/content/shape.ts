// A small engine for bilingual content. A "shape" describes what a form holds
// (texts, groups of fields, lists); the same description validates what the
// server receives and draws the form in the admin. Values always travel as a
// pair: the French version and the English one, built alike.

import type { Locale } from "@/lib/i18n";

export type TextShape = {
  type: "text";
  label: string;
  // Longest text accepted, in characters.
  max: number;
  // Drawn as a multi-line field. The text itself is still a single paragraph.
  area?: boolean;
  // May stay empty even when everything else has to be filled.
  optional?: boolean;
  // Typed once and stored identically in both languages (a name, a color).
  shared?: boolean;
  // An empty English text takes the French one (a technology's name).
  enOptional?: boolean;
  format?: "color" | "url";
};
export type ObjectShape = { type: "object"; fields: Record<string, Shape> };
export type ListShape = { type: "list"; label: string; itemLabel: string; item: Shape; min: number; max: number };
export type Shape = TextShape | ObjectShape | ListShape;

export type Value = string | Value[] | { [key: string]: Value };
export type Pair = { fr: Value; en: Value };
export type Path = (string | number)[];

// `lang` is null when the error is not about one language: a shared text, a list.
export type FieldError = { path: string; lang: Locale | null; message: string };
export type ParseResult = { ok: true; value: Pair } | { ok: false; errors: FieldError[] };

// A draft may be incomplete; "strict" is what the public site may show.
export type Mode = "draft" | "strict";

const COLOR = /^#[0-9a-fA-F]{6}$/;

// Line breaks and tabs become spaces, other control characters and the marks
// that reverse the reading direction are removed.
export function cleanText(input: unknown): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[\t\n\v\f\r\u2028\u2029]+/g, " ")
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/ {2,}/g, " ")
    .trim();
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function isHttps(text: string): boolean {
  try {
    return new URL(text).protocol === "https:";
  } catch {
    return false;
  }
}

// True when nothing in the shape differs between the two languages.
function isShared(shape: Shape): boolean {
  if (shape.type === "text") return shape.shared === true;
  if (shape.type === "list") return isShared(shape.item);
  return Object.values(shape.fields).every(isShared);
}

type Walk = { mode: Mode; errors: FieldError[] };

function checkText(shape: TextShape, text: string, required: boolean): string | null {
  if ([...text].length > shape.max) return `${shape.max} caractères au plus`;
  if (text && shape.format === "color" && !COLOR.test(text)) return "Couleur : # suivi de 6 chiffres hexadécimaux";
  if (text && shape.format === "url" && !isHttps(text)) return "Adresse commençant par https://";
  if (!text && required && !shape.optional) return "À remplir";
  return null;
}

function walk(shape: Shape, fr: unknown, en: unknown, path: Path, state: Walk): Pair {
  const at = path.join(".");
  const strict = state.mode === "strict";

  if (shape.type === "text") {
    const french = cleanText(fr);
    const typedEnglish = shape.shared ? french : cleanText(en);
    const english = typedEnglish || (shape.enOptional ? french : "");

    const frenchError = checkText(shape, french, strict);
    if (frenchError) state.errors.push({ path: at, lang: shape.shared ? null : "fr", message: frenchError });
    if (!shape.shared) {
      // An optional English text that mirrors the French one is never "missing".
      const englishError = checkText(shape, english, strict && !shape.enOptional);
      if (englishError) state.errors.push({ path: at, lang: "en", message: englishError });
    }
    return { fr: french, en: english };
  }

  if (shape.type === "object") {
    const french = isRecord(fr) ? fr : {};
    const english = isRecord(en) ? en : {};
    const result = { fr: {} as Record<string, Value>, en: {} as Record<string, Value> };
    for (const [key, field] of Object.entries(shape.fields)) {
      const pair = walk(field, french[key], english[key], [...path, key], state);
      result.fr[key] = pair.fr;
      result.en[key] = pair.en;
    }
    return result;
  }

  const french = Array.isArray(fr) ? fr : [];
  const english = isShared(shape.item) ? french : Array.isArray(en) ? en : [];
  if (french.length !== english.length) {
    state.errors.push({ path: at, lang: null, message: "Les deux langues doivent avoir le même nombre d'éléments" });
  } else if (french.length > shape.max) {
    state.errors.push({ path: at, lang: null, message: `${shape.max} éléments au plus` });
  } else if (strict && french.length < shape.min) {
    state.errors.push({ path: at, lang: null, message: `Au moins ${shape.min}` });
  }

  const length = Math.min(french.length, english.length, shape.max);
  const result = { fr: [] as Value[], en: [] as Value[] };
  for (let index = 0; index < length; index += 1) {
    const pair = walk(shape.item, french[index], english[index], [...path, index], state);
    result.fr.push(pair.fr);
    result.en.push(pair.en);
  }
  return result;
}

// Rebuilds the pair from the shape: unknown keys are dropped and anything of
// an unexpected type becomes blank, so the result can be stored as it is.
export function parsePair(shape: Shape, input: unknown, mode: Mode): ParseResult {
  const root = isRecord(input) ? input : {};
  const state: Walk = { mode, errors: [] };
  const value = walk(shape, root.fr, root.en, [], state);
  return state.errors.length ? { ok: false, errors: state.errors } : { ok: true, value };
}

export function blank(shape: Shape): Value {
  if (shape.type === "text") return "";
  if (shape.type === "list") return [];
  return Object.fromEntries(Object.entries(shape.fields).map(([key, field]) => [key, blank(field)]));
}

export function getAt(value: Value, path: Path): Value | undefined {
  let current: Value | undefined = value;
  for (const key of path) {
    if (Array.isArray(current)) current = typeof key === "number" ? current[key] : undefined;
    else if (isRecord(current)) current = (current as { [key: string]: Value })[String(key)];
    else return undefined;
  }
  return current;
}

// Returns a copy of `value` with what sits at `path` replaced.
function updateAt(value: Value | undefined, path: Path, change: (current: Value | undefined) => Value): Value {
  if (path.length === 0) return change(value);
  const [key, ...rest] = path;
  if (typeof key === "number") {
    const list = Array.isArray(value) ? [...value] : [];
    list[key] = updateAt(list[key], rest, change);
    return list;
  }
  const record = isRecord(value) ? (value as { [key: string]: Value }) : {};
  return { ...record, [key]: updateAt(record[key], rest, change) };
}

const onBoth = (pair: Pair, path: Path, change: (current: Value | undefined) => Value): Pair => ({
  fr: updateAt(pair.fr, path, change),
  en: updateAt(pair.en, path, change),
});

const listOf = (value: Value | undefined): Value[] => (Array.isArray(value) ? value : []);

export function setText(pair: Pair, path: Path, lang: Locale | "both", text: string): Pair {
  return {
    fr: lang === "en" ? pair.fr : updateAt(pair.fr, path, () => text),
    en: lang === "fr" ? pair.en : updateAt(pair.en, path, () => text),
  };
}

// The three list operations act on both languages at once, so an item never
// loses its translation.
export function listInsert(pair: Pair, path: Path, item: Shape): Pair {
  return onBoth(pair, path, (current) => [...listOf(current), blank(item)]);
}

export function listRemove(pair: Pair, path: Path, index: number): Pair {
  return onBoth(pair, path, (current) => listOf(current).filter((_, position) => position !== index));
}

export function listMove(pair: Pair, path: Path, index: number, delta: -1 | 1): Pair {
  return onBoth(pair, path, (current) => {
    const list = [...listOf(current)];
    const target = index + delta;
    if (index < 0 || index >= list.length || target < 0 || target >= list.length) return list;
    [list[index], list[target]] = [list[target], list[index]];
    return list;
  });
}
