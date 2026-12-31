import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { projects } from "@/content/projects";
import { blankProject, toForm } from "@/lib/content/project";
import type { ProjectStatus } from "@/lib/content/store";
import { PreviewLink, ProjectForm } from "./project-form";

// The form reaches the server through these; nothing is sent while drawing.
vi.mock("@/lib/admin/content-actions", () => ({
  saveDraftAction: async () => ({ ok: true, slug: "x" }),
  publishProjectAction: async () => ({ ok: true, slug: "x" }),
  discardDraftAction: async () => ({ ok: true, slug: "x" }),
  setHiddenAction: async () => {},
  deleteDraftAction: async () => {},
}));

const { slug, ...content } = projects[0];
const render = (state: ProjectStatus["state"], changed = false, initial = toForm(content)) =>
  renderToStaticMarkup(
    <ProjectForm slug={slug} initial={initial} status={{ state, changed }} base="/porte-test-123" uploadUrl={null} />,
  );
// Each form puts its own prefix before its ids, so a field is found by the end of its id.
const tag = (html: string, id: string) => html.match(new RegExp(`<input[^>]*id="[^"]*${id}"[^>]*>`))?.[0] ?? "";

test("the form has the eight parts, with both languages side by side", () => {
  const html = render("online");
  for (const part of ["Identité", "Textes", "Ce que j&#x27;ai construit", "Points techniques", "Chiffres", "Stack", "Liens", "Médias"]) {
    expect(html).toContain(`>${part}</h2>`);
  }
  expect(html).toMatch(/id="[^"]*p-tagline-fr"/);
  expect(html).toMatch(/id="[^"]*p-tagline-en"/);
  expect(tag(html, "p-name")).toContain(`value="${projects[0].name}"`);
  expect(html).toContain("En ligne");
});

test("the address can be edited only before the first publication", () => {
  expect(tag(render("draft"), "project-address")).not.toContain('disabled=""');
  expect(tag(render("online"), "project-address")).toContain('disabled=""');
  expect(tag(render("hidden"), "project-address")).toContain('disabled=""');
});

test("the preview opens the saved draft in another tab", () => {
  const html = render("online");
  expect(html).toMatch(new RegExp(`<a[^>]*href="/porte-test-123/projets/${slug}/apercu"[^>]*>`));
  expect(html.match(new RegExp(`<a[^>]*href="/porte-test-123/projets/${slug}/apercu"[^>]*>`))?.[0]).toContain('target="_blank"');
  expect(html).not.toContain("backoffice");
});

test("each state offers its own actions", () => {
  const draft = render("draft", false, toForm(blankProject("Nouveau")));
  expect(draft).toContain("Supprimer ce brouillon");
  expect(draft).not.toContain("Masquer");
  expect(draft).not.toContain("Annuler les modifications");

  const online = render("online", true);
  expect(online).toContain("Masquer");
  expect(online).toContain("Annuler les modifications");
  expect(online).not.toContain("Supprimer ce brouillon");
  expect(online).not.toContain("Ce projet est masqué");

  const hidden = render("hidden");
  expect(hidden).toContain("Remettre en ligne");
  expect(hidden).toContain("Ce projet est masqué : publier ne le remet pas en ligne.");
  expect(hidden).not.toContain("Annuler les modifications");

  for (const html of [draft, online, hidden]) {
    expect(html).toContain("Enregistrer le brouillon");
    expect(html).toContain("Publier");
  }
});

// The admin keeps the page that was just left in the document, hidden: the
// forms of two projects can be there together.
test("two forms in one document share no id", () => {
  const html = renderToStaticMarkup(
    <>
      <ProjectForm slug={slug} initial={toForm(content)} status={{ state: "online", changed: false }} base="/porte-test-123" uploadUrl={null} />
      <ProjectForm slug="autre" initial={toForm(content)} status={{ state: "online", changed: false }} base="/porte-test-123" uploadUrl={null} />
    </>,
  );
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
  expect(ids.length).toBeGreaterThan(40);
  expect(new Set(ids).size).toBe(ids.length);
  // Every label and every error note still points at an id that exists.
  const targets = [...html.matchAll(/ (?:for|aria-describedby)="([^"]+)"/g)].map((match) => match[1]);
  expect(targets.filter((target) => !ids.includes(target))).toEqual([]);
});

test("the preview waits for the draft to be saved, and the site says so itself", () => {
  const blocked = renderToStaticMarkup(<PreviewLink href="/porte-test-123/projets/boble/apercu" blocked />);
  expect(blocked).toContain('aria-disabled="true"');
  expect(blocked).not.toContain("href=");
  expect(blocked).toMatch(/role="tooltip"[^>]*>Enregistre d&#x27;abord le brouillon</);
  expect(blocked).not.toMatch(/ title="/);

  const open = renderToStaticMarkup(<PreviewLink href="/porte-test-123/projets/boble/apercu" blocked={false} />);
  expect(open).toContain('href="/porte-test-123/projets/boble/apercu"');
  expect(open).toContain('target="_blank"');
  expect(open).not.toContain("tooltip");
});
