import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { SECTIONS, sectionDefaults } from "@/lib/content/sections";
import { SectionForm } from "./section-form";

// The form calls the server through these two; nothing is sent while drawing.
vi.mock("@/lib/admin/content-actions", () => ({
  saveSectionAction: async () => ({ ok: true }),
  resetSectionAction: async () => ({ ok: true }),
}));

const form = (edited: boolean) => (
  <SectionForm
    sectionKey="hero"
    title={SECTIONS.hero.title}
    shape={SECTIONS.hero.shape}
    initial={sectionDefaults("hero")}
    defaults={sectionDefaults("hero")}
    edited={edited}
  />
);
const render = (edited: boolean) => renderToStaticMarkup(form(edited));

test("a section shows its name, its state and its texts in both languages", () => {
  const html = render(false);
  expect(html).toContain("Accroche");
  expect(html).toContain("Texte d&#x27;origine");
  expect(html).toMatch(/id="[^"]*hero-intro-fr"/);
  expect(html).toMatch(/id="[^"]*hero-intro-en"/);
});

test("there is nothing to save until a text changes", () => {
  expect(render(false)).toMatch(/<button[^>]*disabled=""[^>]*>Enregistrer<\/button>/);
});

test("the way back to the original text is offered only once a section was edited", () => {
  expect(render(false)).not.toContain("Revenir au texte d&#x27;origine");
  const edited = render(true);
  expect(edited).toContain("Revenir au texte d&#x27;origine");
  expect(edited).toContain("Modifié");
});

// The admin keeps the page that was just left in the document, hidden: the
// same form can be there twice.
test("two forms in one document share no id", () => {
  const html = renderToStaticMarkup(
    <>
      {form(false)}
      {form(true)}
    </>,
  );
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
  expect(ids.length).toBeGreaterThan(6);
  expect(new Set(ids).size).toBe(ids.length);
});

test("a section opens from a button of the site and is closed on arrival", () => {
  const html = render(false);
  expect(html).not.toContain("<details");
  const opener = html.match(/<button[^>]*aria-expanded="[^"]*"[^>]*>/)?.[0] ?? "";
  expect(opener).toContain('aria-expanded="false"');
  const panel = opener.match(/aria-controls="([^"]+)"/)?.[1] ?? "missing";
  const drawn = (html.match(/<div[^>]*>/g) ?? []).find((each) => each.includes(`id="${panel}"`)) ?? "";
  expect(drawn).toContain('hidden=""');
  // The name of the section is a heading, and the heading is the button.
  expect(html).toMatch(/<h2[^>]*><button/);
});
