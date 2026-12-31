import { expect, test, vi } from "vitest";
import { projects } from "@/content/projects";
import {
  blankProject,
  errorLabel,
  errorTarget,
  isMediaSrc,
  parseProject,
  parseStored,
  previewContent,
  PROJECT_SHAPE,
  sameContent,
  SLUG_PATTERN,
  toForm,
  type ProjectContent,
  type ProjectForm,
} from "./project";
import type { FieldError } from "./shape";

const contentOf = (slug: string): ProjectContent => {
  const found = projects.find((project) => project.slug === slug);
  if (!found) throw new Error(`no project ${slug}`);
  const content: Partial<typeof found> = structuredClone(found);
  delete content.slug;
  return content as ProjectContent;
};

const formOf = (slug: string): ProjectForm => toForm(contentOf(slug));
const errorsOf = (form: unknown, mode: "draft" | "strict"): FieldError[] => {
  const result = parseProject(form, mode);
  return result.ok ? [] : result.errors;
};
const fr = (form: ProjectForm) => form.text.fr as Record<string, unknown>;
const en = (form: ProjectForm) => form.text.en as Record<string, unknown>;

test("every project of the site survives the round trip", () => {
  for (const project of projects) {
    const content = contentOf(project.slug);
    const result = parseProject(toForm(content), "strict");
    expect(result.ok ? [] : result.errors, project.slug).toEqual([]);
    if (result.ok) expect(sameContent(result.value, content), project.slug).toBe(true);
  }
});

test("a blank project saves as a draft but cannot be published", () => {
  const form = toForm(blankProject("  Nouveau  "));
  expect(fr(form).name).toBe("Nouveau");
  expect(parseProject(form, "draft").ok).toBe(true);

  const errors = errorsOf(form, "strict");
  expect(errors).toContainEqual({ path: "tagline", lang: "fr", message: "À remplir" });
  expect(errors).toContainEqual({ path: "tagline", lang: "en", message: "À remplir" });
  expect(errors).toContainEqual({ path: "built", lang: null, message: "Au moins 1" });
  expect(errors).toContainEqual({ path: "stack", lang: null, message: "Au moins 1" });
  expect(errors).toContainEqual({ path: "media", lang: null, message: "Ajoute une vidéo ou une image de couverture" });
  expect(errors).toContainEqual({ path: "media.frame.label", lang: null, message: "À remplir" });
});

test("a half-translated project names the field and the language", () => {
  const form = formOf("boble");
  en(form).summary = "";
  expect(parseProject(form, "draft").ok).toBe(true);
  expect(errorsOf(form, "strict")).toEqual([{ path: "summary", lang: "en", message: "À remplir" }]);
});

test("the name, the colors, the stack and the links are typed once", () => {
  const form = formOf("boble");
  en(form).name = "Other";
  en(form).stack = [];
  const result = parseProject(form, "strict");
  expect(result.ok && result.value.name).toBe("Boble");
  expect(result.ok && result.value.stack).toEqual(contentOf("boble").stack);
  expect(Object.keys(PROJECT_SHAPE.fields)).toContain("accentA");
});

test("phones need three screens", () => {
  const form = formOf("kory");
  form.media.phones = form.media.phones?.slice(0, 2);
  expect(parseProject(form, "draft").ok).toBe(true);
  expect(errorsOf(form, "strict")).toEqual([
    { path: "media.phones", lang: null, message: "Au moins 3 écrans de téléphone" },
  ]);
});

test("a screen project needs a video or a cover", () => {
  const form = formOf("boble");
  delete form.media.video;
  expect(errorsOf(form, "strict")).toEqual([
    { path: "media", lang: null, message: "Ajoute une vidéo ou une image de couverture" },
  ]);
});

test("media addresses outside the site and the store are refused", () => {
  for (const src of ["//evil.example/x.jpg", "https://evil.example/x.jpg", "javascript:alert(1)", "/\\evil", "x.jpg", "/a b.jpg"]) {
    expect(isMediaSrc(src), src).toBe(false);
    const form = formOf("cadence");
    if (form.media.cover) form.media.cover.src = src;
    expect(errorsOf(form, "draft"), src).toEqual([
      { path: "media.cover.src", lang: null, message: "Adresse de fichier non reconnue" },
    ]);
  }
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_ABC_not-a-real-key");
  for (const src of ["/projects/a/b.jpg", "https://abc.public.blob.vercel-storage.com/x-1.jpg"]) {
    expect(isMediaSrc(src), src).toBe(true);
  }
  expect(isMediaSrc("https://public.blob.vercel-storage.com.evil.example/x.jpg")).toBe(false);
  expect(isMediaSrc("http://abc.public.blob.vercel-storage.com/x.jpg")).toBe(false);
  // Only the owner's store, never someone else's.
  expect(isMediaSrc("https://other.public.blob.vercel-storage.com/x.jpg")).toBe(false);
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  expect(isMediaSrc("https://abc.public.blob.vercel-storage.com/x-1.jpg")).toBe(false);
  vi.unstubAllEnvs();
});

// The site's image component refuses an address with a query string and
// stops the whole page: such an address must never be stored.
test("a media address carries no query string and no fragment", () => {
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_ABC_not-a-real-key");
  for (const src of ["/projects/a/b.jpg?v=2", "/projects/a/b.jpg#top", "https://abc.public.blob.vercel-storage.com/x.jpg?download=1", "https://abc.public.blob.vercel-storage.com/x.jpg#a"]) {
    expect(isMediaSrc(src), src).toBe(false);
  }
  const form = formOf("boble");
  if (form.media.video) form.media.video.poster += "?v=2";
  expect(errorsOf(form, "strict")).toEqual([
    { path: "media.video.poster", lang: null, message: "Adresse de fichier non reconnue" },
  ]);
  vi.unstubAllEnvs();
});

test("sizes must be whole positive numbers", () => {
  for (const width of [1.5, -3, "abc", 20001, null]) {
    const form = formOf("cadence");
    if (form.media.cover) (form.media.cover as { width: unknown }).width = width;
    expect(errorsOf(form, "draft"), String(width)).toEqual([
      { path: "media.cover", lang: null, message: "Dimensions invalides" },
    ]);
  }
  const unknown = formOf("cadence");
  if (unknown.media.cover) unknown.media.cover.width = 0;
  expect(parseProject(unknown, "draft").ok).toBe(true);
  expect(errorsOf(unknown, "strict")).toEqual([{ path: "media.cover", lang: null, message: "Dimensions manquantes" }]);
});

test("every media needs its file and both descriptions to go online", () => {
  const form = formOf("boble");
  if (form.media.video) {
    form.media.video.poster = "";
    form.media.video.alt = { fr: "Vidéo", en: "" };
  }
  if (form.media.gallery) form.media.gallery[1].src = "";
  expect(parseProject(form, "draft").ok).toBe(true);
  expect(errorsOf(form, "strict")).toEqual([
    { path: "media.video.poster", lang: null, message: "Image d'attente manquante" },
    { path: "media.video.alt", lang: "en", message: "À remplir" },
    { path: "media.gallery.1.src", lang: null, message: "Fichier manquant" },
  ]);
});

test("there is room for eight phone screens and twelve previews", () => {
  const form = formOf("kory");
  const shot = form.media.phones?.[0];
  if (!shot) throw new Error("kory has phone screens");
  form.media.phones = Array.from({ length: 9 }, () => ({ ...shot }));
  form.media.gallery = Array.from({ length: 13 }, () => ({ ...shot }));
  expect(errorsOf(form, "draft")).toEqual([
    { path: "media.phones", lang: null, message: "8 écrans au plus" },
    { path: "media.gallery", lang: null, message: "12 aperçus au plus" },
  ]);
});

test("a link must be https", () => {
  const form = formOf("boble");
  fr(form).links = [{ label: "boble.io", href: "http://boble.io/" }];
  expect(errorsOf(form, "draft")).toEqual([
    { path: "links.0.href", lang: null, message: "Adresse commençant par https://" },
  ]);
});

test("a project without links or optional media stores none", () => {
  const form = formOf("boble");
  fr(form).links = [];
  form.media.gallery = [];
  const result = parseProject(form, "strict");
  expect(result.ok && "links" in result.value).toBe(false);
  expect(result.ok && "gallery" in result.value.media).toBe(false);
});

test("an unknown display or frame falls back to the screen in a browser", () => {
  const form = formOf("boble") as unknown as { text: unknown; media: Record<string, unknown> };
  form.media.display = "hologram";
  form.media.frame = { kind: "tv", label: "x" };
  const result = parseProject(form, "draft");
  expect(result.ok && result.value.media.display).toBe("screen");
  expect(result.ok && result.value.media.frame).toEqual({ kind: "browser", label: "x" });
});

test("sameContent ignores key order", () => {
  expect(sameContent({ a: 1, b: [{ c: 2, d: 3 }] }, { b: [{ d: 3, c: 2 }], a: 1 })).toBe(true);
  expect(sameContent({ a: [1, 2] }, { a: [2, 1] })).toBe(false);
  expect(sameContent({ a: 1 }, { a: 1, b: 2 })).toBe(false);
  expect(sameContent({ a: 1, b: undefined }, { a: 1 })).toBe(true);
  expect(sameContent(null, {})).toBe(false);
});

test("parseStored returns null for something that is not a project", () => {
  for (const value of [null, 4, "x", [], { name: 1 }, { media: null }]) {
    expect(parseStored(value)).toBeNull();
  }
  expect(parseStored(contentOf("kory"))).not.toBeNull();
});

test("a project address is lowercase letters, digits and dashes", () => {
  for (const slug of ["ab", "mon-projet-2", "a".repeat(40)]) expect(SLUG_PATTERN.test(slug)).toBe(true);
  for (const slug of ["a", "A-b", "a b", "a_b", "a".repeat(41), "é"]) expect(SLUG_PATTERN.test(slug)).toBe(false);
});

// --- What the admin's form and preview need ---------------------------------

test("a draft's unfinished media are left out of its preview", () => {
  const alt = { fr: "", en: "" };
  const draft = blankProject("Nouveau");
  draft.media = {
    display: "screen",
    frame: { kind: "browser", label: "" },
    video: { src: "/v.mp4", poster: "", width: 1920, height: 1080, alt },
    cover: { src: "/cover.jpg", width: 0, height: 0, alt },
    phones: [
      { src: "/a.png", width: 390, height: 844, alt },
      { src: "", width: 390, height: 844, alt },
    ],
    gallery: [{ src: "", width: 0, height: 0, alt }],
  };

  const preview = previewContent(draft);

  expect(preview.media.video).toBeUndefined();
  expect(preview.media.cover).toBeUndefined();
  expect(preview.media.phones).toEqual([{ src: "/a.png", width: 390, height: 844, alt }]);
  expect(preview.media.gallery).toBeUndefined();
  expect(preview.name).toBe("Nouveau");
  // A complete project is shown as it is.
  const complete = contentOf(projects[0].slug);
  expect(previewContent(complete)).toEqual(complete);
});

test("an error is named the way the form names its field", () => {
  expect(errorLabel({ path: "name", lang: null, message: "À remplir" })).toBe("Nom");
  expect(errorLabel({ path: "tagline", lang: "en", message: "À remplir" })).toBe("Accroche (EN)");
  expect(errorLabel({ path: "built", lang: null, message: "Au moins 1" })).toBe("Ce que j'ai construit");
  expect(errorLabel({ path: "highlights.1.title", lang: "fr", message: "À remplir" })).toBe("Points techniques 2 › Titre (FR)");
  expect(errorLabel({ path: "media", lang: null, message: "x" })).toBe("Médias");
  expect(errorLabel({ path: "media.frame.label", lang: null, message: "x" })).toBe("Médias › Libellé du cadre");
  expect(errorLabel({ path: "media.video.poster", lang: null, message: "x" })).toBe("Médias › Vidéo › image d'attente");
  expect(errorLabel({ path: "media.cover", lang: null, message: "x" })).toBe("Médias › Image de couverture");
  expect(errorLabel({ path: "media.phones", lang: null, message: "x" })).toBe("Médias › Écrans de téléphone");
  expect(errorLabel({ path: "media.phones.0.alt", lang: "en", message: "x" })).toBe("Médias › Écran de téléphone 1 › description (EN)");
  expect(errorLabel({ path: "media.gallery.2.src", lang: null, message: "x" })).toBe("Médias › Aperçu 3 › fichier");
});

test("an error points at the field that shows it", () => {
  expect(errorTarget({ path: "name", lang: null, message: "x" })).toBe("p-name");
  expect(errorTarget({ path: "highlights.1.title", lang: "en", message: "x" })).toBe("p-highlights-1-title-en");
  expect(errorTarget({ path: "media.phones.0.alt", lang: "fr", message: "x" })).toBe("media-phones-0-alt-fr");
  expect(errorTarget({ path: "media", lang: null, message: "x" })).toBe("media");
});
