// A project as the admin edits it. The stored form is the site's own `Project`
// type without its address; the admin's form works on a French/English pair of
// the texts (see shape.ts) plus the media, which have rules of their own.

import type { Project, Shot } from "@/content/projects";
import type { Locale, Localized } from "@/lib/i18n";
import { cleanText, parsePair, type FieldError, type ListShape, type Mode, type ObjectShape, type Pair, type Shape, type TextShape } from "./shape";
import { blobHost } from "./blob-host";

export type ProjectContent = Omit<Project, "slug">;
export type ProjectMedia = Project["media"];
export type ProjectForm = { text: Pair; media: ProjectMedia };

// A project's address: what follows /work/ on the site.
export const SLUG_PATTERN = /^[a-z0-9-]{2,40}$/;

export const MEDIA_LIMITS = {
  phones: 8,
  gallery: 12,
  imageBytes: 8 * 1024 * 1024,
  videoBytes: 50 * 1024 * 1024,
  imageTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
  videoTypes: ["video/mp4", "video/webm"],
} as const;

const MAX_SIDE = 20_000;
const MAX_ALT = 200;
const MAX_FRAME_LABEL = 60;

const text = (label: string, max: number, extra: Partial<TextShape> = {}): TextShape => ({ type: "text", label, max, ...extra });
const once = (label: string, max: number, extra: Partial<TextShape> = {}) => text(label, max, { shared: true, ...extra });
const area = (label: string, max: number) => text(label, max, { area: true });
const object = (fields: Record<string, Shape>): ObjectShape => ({ type: "object", fields });
const list = (label: string, itemLabel: string, min: number, max: number, item: Shape): ListShape => ({
  type: "list",
  label,
  itemLabel,
  item,
  min,
  max,
});

// The name, the colors, the technologies, the links and a figure's value are
// typed once for both languages, as in the site's own data.
export const PROJECT_SHAPE: ObjectShape = object({
  name: once("Nom", 60),
  year: text("Année", 120),
  kind: text("Type", 120),
  role: text("Rôle", 120),
  status: text("Statut", 120),
  accentA: once("Couleur 1", 7, { format: "color" }),
  accentB: once("Couleur 2", 7, { format: "color" }),
  tagline: area("Accroche", 240),
  summary: area("Résumé", 600),
  context: area("Contexte", 1500),
  built: list("Ce que j'ai construit", "un point", 1, 10, area("Point", 400)),
  highlights: list("Points techniques", "un point technique", 0, 6, object({ title: text("Titre", 120), body: area("Texte", 600) })),
  metrics: list("Chiffres", "un chiffre", 0, 4, object({ value: once("Valeur", 12), label: text("Libellé", 120) })),
  stack: list("Stack", "une technologie", 1, 20, once("Nom", 40)),
  links: list("Liens", "un lien", 0, 4, object({ label: once("Libellé", 60), href: once("Adresse", 300, { format: "url" }) })),
});

// A file of the site ("/projects/x/cover.jpg") or a file of the owner's
// store, where the admin uploads. Nothing else may be shown as a project's
// image or video. No query string and no fragment: the site's image component
// refuses them and would stop the whole page.
export function isMediaSrc(value: string): boolean {
  if (/[?#]/.test(value)) return false;
  if (/^\/[^/\\\s][^\\\s]*$/.test(value)) return true;
  try {
    const url = new URL(value);
    const host = blobHost();
    return url.protocol === "https:" && host !== null && url.hostname === host && !url.port && !url.username && !url.password;
  } catch {
    return false;
  }
}

type Loose = Record<string, unknown>;
const isRecord = (value: unknown): value is Loose => typeof value === "object" && value !== null && !Array.isArray(value);

// The texts of a project in one language, flat, as the form edits them.
function textsOf(content: ProjectContent, lang: Locale) {
  return {
    name: content.name,
    year: content.year?.[lang],
    kind: content.kind?.[lang],
    role: content.role?.[lang],
    status: content.status?.[lang],
    accentA: content.accent?.[0],
    accentB: content.accent?.[1],
    tagline: content.tagline?.[lang],
    summary: content.summary?.[lang],
    context: content.context?.[lang],
    built: content.built?.[lang],
    highlights: content.highlights?.[lang],
    metrics: (content.metrics ?? []).map((metric) => ({ value: metric?.value, label: metric?.label?.[lang] })),
    stack: content.stack,
    links: content.links ?? [],
  };
}

export function toForm(content: ProjectContent): ProjectForm {
  // Nothing is checked here: parseProject does that, and what is not a text
  // where one is expected comes out blank.
  return { text: { fr: textsOf(content, "fr"), en: textsOf(content, "en") } as unknown as Pair, media: content.media };
}

type Texts = {
  name: string;
  year: string;
  kind: string;
  role: string;
  status: string;
  accentA: string;
  accentB: string;
  tagline: string;
  summary: string;
  context: string;
  built: string[];
  highlights: { title: string; body: string }[];
  metrics: { value: string; label: string }[];
  stack: string[];
  links: { label: string; href: string }[];
};

function fromPair(pair: Pair, media: ProjectMedia): ProjectContent {
  // The pair was just rebuilt from PROJECT_SHAPE, so it has exactly these fields.
  const fr = pair.fr as unknown as Texts;
  const en = pair.en as unknown as Texts;
  const both = (key: "year" | "kind" | "role" | "status" | "tagline" | "summary" | "context"): Localized => ({
    fr: fr[key],
    en: en[key],
  });

  return {
    name: fr.name,
    year: both("year"),
    accent: [fr.accentA, fr.accentB],
    kind: both("kind"),
    tagline: both("tagline"),
    summary: both("summary"),
    role: both("role"),
    status: both("status"),
    stack: fr.stack,
    metrics: fr.metrics.map((metric, index) => ({ value: metric.value, label: { fr: metric.label, en: en.metrics[index].label } })),
    context: both("context"),
    built: { fr: fr.built, en: en.built },
    highlights: { fr: fr.highlights, en: en.highlights },
    ...(fr.links.length ? { links: fr.links } : {}),
    media,
  };
}

type MediaWalk = { strict: boolean; errors: FieldError[] };

function parseAlt(input: unknown, path: string, state: MediaWalk): Localized {
  const source = isRecord(input) ? input : {};
  const alt = { fr: cleanText(source.fr), en: cleanText(source.en) };
  for (const lang of ["fr", "en"] as const) {
    if ([...alt[lang]].length > MAX_ALT) state.errors.push({ path, lang, message: `${MAX_ALT} caractères au plus` });
    else if (!alt[lang] && state.strict) state.errors.push({ path, lang, message: "À remplir" });
  }
  return alt;
}

function parseSrc(input: unknown, path: string, state: MediaWalk, missing: string): string {
  const src = cleanText(input);
  if (src && !isMediaSrc(src)) state.errors.push({ path, lang: null, message: "Adresse de fichier non reconnue" });
  else if (!src && state.strict) state.errors.push({ path, lang: null, message: missing });
  return src;
}

// Width and height in pixels; 0 while they are not known yet.
function parseSize(input: Loose, path: string, state: MediaWalk): { width: number; height: number } {
  const side = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_SIDE ? value : null);
  const width = side(input.width);
  const height = side(input.height);
  if (width === null || height === null) {
    state.errors.push({ path, lang: null, message: "Dimensions invalides" });
    return { width: 0, height: 0 };
  }
  if (state.strict && (width === 0 || height === 0)) state.errors.push({ path, lang: null, message: "Dimensions manquantes" });
  return { width, height };
}

function parseShot(input: unknown, path: string, state: MediaWalk): Shot {
  const source = isRecord(input) ? input : {};
  const src = parseSrc(source.src, `${path}.src`, state, "Fichier manquant");
  return { src, ...parseSize(source, path, state), alt: parseAlt(source.alt, `${path}.alt`, state) };
}

function parseShots(input: unknown, path: string, max: number, tooMany: string, state: MediaWalk): Shot[] {
  const shots = Array.isArray(input) ? input : [];
  if (shots.length > max) state.errors.push({ path, lang: null, message: tooMany });
  return shots.slice(0, max).map((shot, index) => parseShot(shot, `${path}.${index}`, state));
}

function parseMedia(input: unknown, state: MediaWalk): ProjectMedia {
  const source = isRecord(input) ? input : {};
  const frame = isRecord(source.frame) ? source.frame : {};
  const label = cleanText(frame.label);
  if ([...label].length > MAX_FRAME_LABEL) {
    state.errors.push({ path: "media.frame.label", lang: null, message: `${MAX_FRAME_LABEL} caractères au plus` });
  } else if (!label && state.strict) {
    state.errors.push({ path: "media.frame.label", lang: null, message: "À remplir" });
  }

  const media: ProjectMedia = {
    display: source.display === "phones" ? "phones" : "screen",
    frame: { kind: frame.kind === "window" ? "window" : "browser", label },
  };

  if (isRecord(source.video)) {
    const src = parseSrc(source.video.src, "media.video.src", state, "Fichier manquant");
    const poster = parseSrc(source.video.poster, "media.video.poster", state, "Image d'attente manquante");
    media.video = { src, poster, ...parseSize(source.video, "media.video", state), alt: parseAlt(source.video.alt, "media.video.alt", state) };
  }
  if (isRecord(source.cover)) media.cover = parseShot(source.cover, "media.cover", state);

  const phones = parseShots(source.phones, "media.phones", MEDIA_LIMITS.phones, `${MEDIA_LIMITS.phones} écrans au plus`, state);
  if (phones.length) media.phones = phones;
  const gallery = parseShots(source.gallery, "media.gallery", MEDIA_LIMITS.gallery, `${MEDIA_LIMITS.gallery} aperçus au plus`, state);
  if (gallery.length) media.gallery = gallery;

  if (state.strict) {
    // What the home page's card and the top of the project page need to show.
    if (media.display === "phones" && phones.length < 3) {
      state.errors.push({ path: "media.phones", lang: null, message: "Au moins 3 écrans de téléphone" });
    }
    if (media.display === "screen" && !media.video && !media.cover) {
      state.errors.push({ path: "media", lang: null, message: "Ajoute une vidéo ou une image de couverture" });
    }
  }
  return media;
}

// Checks what the form sent: `{ text, media }`. A draft only has to be well
// formed; "strict" is everything the public page needs, in both languages.
export function parseProject(input: unknown, mode: Mode): { ok: true; value: ProjectContent } | { ok: false; errors: FieldError[] } {
  const source = isRecord(input) ? input : {};
  const texts = parsePair(PROJECT_SHAPE, source.text, mode);
  const state: MediaWalk = { strict: mode === "strict", errors: [] };
  const media = parseMedia(source.media, state);

  const errors = [...(texts.ok ? [] : texts.errors), ...state.errors];
  if (!texts.ok || errors.length) return { ok: false, errors };
  return { ok: true, value: fromPair(texts.value, media) };
}

// What the database holds is checked again before the public site shows it.
export function parseStored(value: unknown): ProjectContent | null {
  if (!isRecord(value)) return null;
  try {
    const result = parseProject(toForm(value as ProjectContent), "strict");
    return result.ok ? result.value : null;
  } catch {
    return null;
  }
}

export function blankProject(name: string): ProjectContent {
  const empty = (): Localized => ({ fr: "", en: "" });
  return {
    name: cleanText(name),
    year: empty(),
    accent: ["#8b7bff", "#4de2f0"],
    kind: empty(),
    tagline: empty(),
    summary: empty(),
    role: empty(),
    status: empty(),
    stack: [],
    metrics: [],
    context: empty(),
    built: { fr: [], en: [] },
    highlights: { fr: [], en: [] },
    media: { display: "screen", frame: { kind: "browser", label: "" } },
  };
}

// Same content whatever the order of the keys: the database returns the keys
// of a stored object in an order of its own.
export function sameContent(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, index) => sameContent(item, b[index]));
  }
  if (isRecord(a) && isRecord(b)) {
    const keys = (value: Loose) => Object.keys(value).filter((key) => value[key] !== undefined);
    const mine = keys(a);
    return mine.length === keys(b).length && mine.every((key) => sameContent(a[key], b[key]));
  }
  return a === b;
}

// --- For the admin's form and preview ----------------------------------------

// The preview draws a draft the way the public page would. An image or a video
// the draft has not finished describing (no file, no size) cannot be drawn: it
// is left out, and the page shows what is ready.
export function previewContent(content: ProjectContent): ProjectContent {
  const drawable = (shot: Shot) => Boolean(shot.src) && shot.width > 0 && shot.height > 0;
  const { video, cover, phones, gallery, ...rest } = content.media;
  const media: ProjectMedia = { ...rest };
  if (video && video.poster && drawable(video)) media.video = video;
  if (cover && drawable(cover)) media.cover = cover;
  const readyPhones = (phones ?? []).filter(drawable);
  if (readyPhones.length) media.phones = readyPhones;
  const readyGallery = (gallery ?? []).filter(drawable);
  if (readyGallery.length) media.gallery = readyGallery;
  return { ...content, media };
}

// Prefix of the ids of the form's text fields; a media's id starts with "media".
export const PROJECT_FIELD_PREFIX = "p";

// The id of the field (or of the block) that shows an error.
export function errorTarget(error: FieldError): string {
  const parts = error.path.split(".");
  const start = parts[0] === "media" ? [] : [PROJECT_FIELD_PREFIX];
  return [...start, ...parts, ...(error.lang ? [error.lang] : [])].join("-");
}

const MEDIA_BLOCKS: Record<string, string> = {
  video: "Vidéo",
  cover: "Image de couverture",
  phones: "Écrans de téléphone",
  gallery: "Aperçus",
};
const MEDIA_ITEMS: Record<string, string> = { phones: "Écran de téléphone", gallery: "Aperçu" };
const MEDIA_PARTS: Record<string, string> = { src: "fichier", poster: "image d'attente", alt: "description" };

function mediaNames([block, ...rest]: string[]): string[] {
  if (block === undefined) return [];
  if (block === "frame") return ["Libellé du cadre"];
  const [first, ...after] = rest;
  const listed = MEDIA_ITEMS[block] !== undefined && first !== undefined && /^\d+$/.test(first);
  const name = listed ? `${MEDIA_ITEMS[block]} ${Number(first) + 1}` : (MEDIA_BLOCKS[block] ?? block);
  const part = listed ? after[0] : first;
  return part ? [name, MEDIA_PARTS[part] ?? part] : [name];
}

function textNames(parts: string[]): string[] {
  const names: string[] = [];
  let shape: Shape | undefined = PROJECT_SHAPE;
  for (const part of parts) {
    if (!shape) break;
    if (shape.type === "object") {
      shape = shape.fields[part];
      if (shape && shape.type !== "object") names.push(shape.label);
    } else if (shape.type === "list") {
      // The element's number joins the list's name: "Points techniques 2".
      names[names.length - 1] = `${names.at(-1)} ${Number(part) + 1}`;
      shape = shape.item;
    }
  }
  return names;
}

// How the form names the field an error is about, for the list of what is
// missing: "Points techniques 2 › Titre (EN)".
export function errorLabel(error: FieldError): string {
  const parts = error.path.split(".");
  const names = parts[0] === "media" ? ["Médias", ...mediaNames(parts.slice(1))] : textNames(parts);
  return names.join(" › ") + (error.lang ? ` (${error.lang.toUpperCase()})` : "");
}
