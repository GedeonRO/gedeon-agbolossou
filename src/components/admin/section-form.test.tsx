import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { SECTIONS, sectionDefaults } from "@/lib/content/sections";
import { SectionForm } from "./section-form";

// The form calls the server through these two; nothing is sent while drawing.
vi.mock("@/lib/admin/content-actions", () => ({
  saveSectionAction: async () => ({ ok: true }),
  resetSectionAction: async () => ({ ok: true }),
}));

const render = (edited: boolean) =>
  renderToStaticMarkup(
    <SectionForm
      sectionKey="hero"
      title={SECTIONS.hero.title}
      shape={SECTIONS.hero.shape}
      initial={sectionDefaults("hero")}
      defaults={sectionDefaults("hero")}
      edited={edited}
    />,
  );

test("a section shows its name, its state and its texts in both languages", () => {
  const html = render(false);
  expect(html).toContain("Accroche");
  expect(html).toContain("Texte d&#x27;origine");
  expect(html).toContain('id="hero-intro-fr"');
  expect(html).toContain('id="hero-intro-en"');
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
