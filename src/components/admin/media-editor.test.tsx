import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { ProjectMedia } from "@/lib/content/project";
import type { FieldError } from "@/lib/content/shape";
import { MediaEditor } from "./media-editor";

const shot = (src: string, fr: string, en: string, width = 390, height = 844) => ({ src, width, height, alt: { fr, en } });
const media: ProjectMedia = {
  display: "phones",
  frame: { kind: "browser", label: "boble.io" },
  cover: shot("/projects/boble/cover.jpg", "Accueil", "Home", 2400, 1500),
  phones: [shot("/p/1.png", "Écran un", "Screen one"), shot("", "", ""), shot("/p/3.png", "Écran trois", "Screen three", 0, 0)],
};

const render = (errors: FieldError[] = [], uploadUrl: string | null = null, value = media) =>
  renderToStaticMarkup(<MediaEditor value={value} onChange={() => {}} errors={errors} uploadUrl={uploadUrl} />);
const tag = (html: string, id: string) => html.match(new RegExp(`<(?:input|textarea)[^>]*id="${id}"[^>]*>`))?.[0] ?? "";

test("without storage it asks for a site address and offers no upload", () => {
  const html = render();
  expect(html).toContain("Stockage des fichiers non configuré : indique l&#x27;adresse d&#x27;un fichier du site.");
  expect(html).not.toContain("Envoyer");
  expect(tag(html, "media-cover-src")).toContain('value="/projects/boble/cover.jpg"');
  expect(html).toContain("2400 × 1500 px");
});

test("shows one row per phone screen with both descriptions", () => {
  const html = render();
  expect(tag(html, "media-phones-0-alt-fr")).toContain('value="Écran un"');
  expect(tag(html, "media-phones-0-alt-en")).toContain('value="Screen one"');
  expect(tag(html, "media-phones-2-alt-en")).toContain('value="Screen three"');
  expect(html).not.toContain('id="media-phones-3-src"');
  // A file whose size is not known yet says so.
  expect(html).toContain("Dimensions inconnues");
  expect(html).toContain("Ajouter un écran");
});

test("the display, the frame and the optional media can be chosen", () => {
  const html = render();
  const radio = (name: string, value: string) =>
    html.match(/<input[^>]*>/g)?.find((each) => each.includes(`name="${name}"`) && each.includes(`value="${value}"`)) ?? "";
  expect(radio("media-display", "phones")).toContain('checked=""');
  expect(radio("media-display", "screen")).not.toContain("checked");
  expect(radio("media-frame", "browser")).toContain('checked=""');
  expect(tag(html, "media-frame-label")).toContain('value="boble.io"');
  // There is a cover, so it can be removed; there is no video, so one can be added.
  expect(html).toContain("Retirer l&#x27;image de couverture");
  expect(html).toContain("Ajouter une vidéo");
  expect(html).not.toContain('id="media-video-src"');
});

test("an error is shown on the media it names", () => {
  const html = render([
    { path: "media", lang: null, message: "Ajoute une vidéo ou une image de couverture" },
    { path: "media.phones", lang: null, message: "Au moins 3 écrans de téléphone" },
    { path: "media.phones.1.src", lang: null, message: "Fichier manquant" },
    { path: "media.phones.2", lang: null, message: "Dimensions manquantes" },
    { path: "media.cover.alt", lang: "en", message: "À remplir" },
  ]);
  expect(html).toContain("Ajoute une vidéo ou une image de couverture");
  expect(html).toContain("Au moins 3 écrans de téléphone");
  expect(tag(html, "media-phones-1-src")).toContain('aria-describedby="media-phones-1-src-error"');
  expect(html).toMatch(/<p[^>]*id="media-phones-1-src-error"[^>]*>Fichier manquant<\/p>/);
  expect(html).toContain("Dimensions manquantes");
  expect(tag(html, "media-cover-alt-en")).toContain('aria-invalid="true"');
  expect(tag(html, "media-cover-alt-fr")).not.toContain("aria-invalid");
});
