import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { NAV_ITEMS, Sidebar } from "./sidebar";

const segment = vi.hoisted(() => ({ current: null as string | null }));
vi.mock("next/navigation", () => ({ useSelectedLayoutSegment: () => segment.current }));

const logout = async () => {};
const render = () => renderToStaticMarkup(<Sidebar base="/porte-test-123" logout={logout} />);

beforeEach(() => {
  segment.current = null;
});

test("lists the five sections with the admin's address", () => {
  const html = render();
  expect(NAV_ITEMS.map((item) => item.label)).toEqual(["Vue d'ensemble", "Visites", "Liens", "Projets", "Présentation"]);
  for (const sub of ["", "/visites", "/liens", "/projets", "/presentation"]) {
    expect(html).toContain(`href="/porte-test-123${sub}"`);
  }
  expect(html).not.toContain("backoffice");
});

test("marks the current section", () => {
  const current = (html: string) => html.match(/<a[^>]*aria-current="page"[^>]*>/g) ?? [];

  expect(current(render())).toHaveLength(1);
  expect(current(render())[0]).toContain('href="/porte-test-123"');

  segment.current = "projets";
  expect(current(render())).toHaveLength(1);
  expect(current(render())[0]).toContain('href="/porte-test-123/projets"');
});

test("every entry keeps its name when collapsed", () => {
  const html = render();
  for (const item of NAV_ITEMS) {
    const label = item.label.replace("'", "&#x27;");
    // The name stays in the markup for screen readers; collapsed, the site
    // draws it beside the icon on hover or keyboard focus.
    expect(html).toMatch(new RegExp(`<span class="[^"]*nav-name[^"]*">${label}</span>`));
  }
  // Never the browser's own tooltip.
  expect(html).not.toMatch(/ title="/);
});

test("has the theme, collapse and sign-out controls", () => {
  const html = render();
  expect(html).toContain("Mode clair");
  expect(html).toContain("Réduire le menu");
  expect(html).toContain("Déconnexion");
  expect(html).toMatch(/<button[^>]*aria-pressed="false"/);
});

test("on small screens a button opens the menu it controls", () => {
  const html = render();
  expect(html).toMatch(/<button[^>]*aria-controls="admin-menu"[^>]*aria-expanded="false"/);
  expect(html).toContain('id="admin-menu"');
});
