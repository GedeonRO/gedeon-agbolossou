import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { FieldError, ObjectShape, Pair } from "@/lib/content/shape";
import { ShapeEditor } from "./shape-editor";

const shape: ObjectShape = {
  type: "object",
  fields: {
    name: { type: "text", label: "Nom", max: 60, shared: true },
    intro: { type: "text", label: "Introduction", max: 600, area: true },
    figures: {
      type: "list",
      label: "Chiffres",
      itemLabel: "un chiffre",
      min: 2,
      max: 2,
      item: { type: "object", fields: { value: { type: "text", label: "Valeur", max: 12 } } },
    },
    tags: { type: "list", label: "Tags", itemLabel: "un tag", min: 0, max: 3, item: { type: "text", label: "Tag", max: 40, enOptional: true } },
  },
};

const value: Pair = {
  fr: { name: "Ada", intro: "Bonjour", figures: [{ value: "1" }, { value: "2" }], tags: ["React"] },
  en: { name: "Ada", intro: "Hello", figures: [{ value: "1" }, { value: "2" }], tags: [""] },
};

const render = (errors: FieldError[] = [], only?: string[]) =>
  renderToStaticMarkup(<ShapeEditor shape={shape} value={value} onChange={() => {}} errors={errors} idPrefix="t" only={only} />);

test("a translated text has a French and an English field", () => {
  const html = render();
  expect(html).toContain('id="t-intro-fr"');
  expect(html).toContain('id="t-intro-en"');
  expect(html).toMatch(/<textarea[^>]*id="t-intro-fr"[^>]*>Bonjour<\/textarea>/);
  expect(html).toMatch(/<textarea[^>]*id="t-intro-en"[^>]*>Hello<\/textarea>/);
  expect(html).toContain("Introduction");
});

test("a shared text has one field", () => {
  const html = render();
  expect(html).toContain('id="t-name"');
  expect(html).not.toContain('id="t-name-fr"');
  expect(html).not.toContain('id="t-name-en"');
});

test("a fixed-length list has no add or remove buttons", () => {
  const html = render([], ["figures"]);
  expect(html).toContain('id="t-figures-1-value-en"');
  expect(html).not.toContain("Ajouter");
  expect(html).not.toContain("Retirer");
  expect(html).toContain("Monter");
});

test("an open list can grow, shrink and be reordered", () => {
  const html = render([], ["tags"]);
  expect(html).toContain("Ajouter un tag");
  expect(html).toContain("Retirer");
  // The English name of a technology is optional.
  expect(html).toContain("si différent");
});

test("only the requested fields are drawn", () => {
  const html = render([], ["name"]);
  expect(html).toContain('id="t-name"');
  expect(html).not.toContain("Introduction");
});

test("an error is shown under its field and linked to it", () => {
  const html = render([
    { path: "intro", lang: "en", message: "À remplir" },
    { path: "tags", lang: null, message: "3 éléments au plus" },
  ]);
  expect(html).toMatch(/<textarea[^>]*aria-describedby="t-intro-en-error"[^>]*aria-invalid="true"/);
  expect(html).toMatch(/<p[^>]*id="t-intro-en-error"[^>]*>À remplir<\/p>/);
  expect(html).not.toContain('id="t-intro-fr-error"');
  expect(html).toContain("3 éléments au plus");
});

test("a list at its smallest cannot lose an element, and at its largest cannot gain one", () => {
  const bounded: ObjectShape = {
    type: "object",
    fields: { lines: { type: "list", label: "Lignes", itemLabel: "une ligne", min: 1, max: 2, item: { type: "text", label: "Ligne", max: 40 } } },
  };
  const draw = (lines: string[]) =>
    renderToStaticMarkup(
      <ShapeEditor shape={bounded} value={{ fr: { lines }, en: { lines } }} onChange={() => {}} errors={[]} idPrefix="b" />,
    );
  const disabled = (label: string) => new RegExp(`<button[^>]*disabled=""[^>]*>(?:(?!</button>).)*${label}`);

  const smallest = draw(["a"]);
  expect(smallest).toMatch(disabled("Retirer"));
  expect(smallest).not.toMatch(disabled("Ajouter une ligne"));

  const largest = draw(["a", "b"]);
  expect(largest).toMatch(disabled("Ajouter une ligne"));
  expect(largest).not.toMatch(disabled("Retirer"));
});
