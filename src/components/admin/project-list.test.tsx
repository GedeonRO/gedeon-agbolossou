import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { ProjectStatus } from "@/lib/content/store";
import { ProjectList, statusLabel } from "./project-list";

const row = (slug: string, name: string, state: ProjectStatus["state"], changed = false) => ({ slug, name, status: { state, changed } });
const rows = [
  row("boble", "Boble", "online"),
  row("mesa", "Mesa", "online", true),
  row("ancien", "Ancien", "hidden"),
  row("retouche", "Retouché", "hidden", true),
  row("nouveau", "Nouveau", "draft"),
];

const html = renderToStaticMarkup(
  <ProjectList rows={rows} base="/porte-test-123" move={async () => {}} setHidden={async () => {}} />,
);
// The markup of one project's row.
const rowOf = (slug: string) => html.split("<li").find((part) => part.includes(`/projets/${slug}"`)) ?? "";

test("shows each project's state in words", () => {
  expect(statusLabel({ state: "draft", changed: false })).toBe("Brouillon");
  expect(statusLabel({ state: "online", changed: false })).toBe("En ligne");
  expect(statusLabel({ state: "online", changed: true })).toBe("En ligne · modifications non publiées");
  expect(statusLabel({ state: "hidden", changed: false })).toBe("Masqué");
  expect(statusLabel({ state: "hidden", changed: true })).toBe("Masqué · modifications non publiées");

  expect(rowOf("mesa")).toContain("En ligne · modifications non publiées");
  expect(rowOf("nouveau")).toContain("Brouillon");
  expect(rowOf("boble")).toContain('href="/porte-test-123/projets/boble"');
  expect(rowOf("boble")).toContain("Boble");
  expect(html).not.toContain("backoffice");
});

test("the first row cannot go up and the last cannot go down", () => {
  const disabled = (label: string) => new RegExp(`<button[^>]*disabled=""[^>]*>(?:(?!</button>).)*${label}`);
  expect(rowOf("boble")).toMatch(disabled("Monter"));
  expect(rowOf("boble")).not.toMatch(disabled("Descendre"));
  expect(rowOf("mesa")).not.toMatch(disabled("Monter"));
  expect(rowOf("nouveau")).toMatch(disabled("Descendre"));
  expect(rowOf("nouveau")).not.toMatch(disabled("Monter"));
});

test("an online project can be hidden, a hidden one shown again, a draft neither", () => {
  expect(rowOf("boble")).toContain("Masquer");
  expect(rowOf("boble")).not.toContain("Remettre en ligne");
  expect(rowOf("ancien")).toContain("Remettre en ligne");
  expect(rowOf("ancien")).not.toContain("Masquer");
  expect(rowOf("nouveau")).not.toContain("Masquer");
  expect(rowOf("nouveau")).not.toContain("Remettre en ligne");
});

test("a new project asks for a name and shows the address it will get", async () => {
  const { NewProjectForm } = await import("./new-project-form");
  const form = renderToStaticMarkup(<NewProjectForm siteUrl="https://gedeon.example" create={async () => ({ ok: true })} />);
  const input = (name: string) => form.match(/<input[^>]*>/g)?.find((tag) => tag.includes(`name="${name}"`)) ?? "";
  expect(input("name")).toContain('maxLength="60"');
  expect(input("slug")).toContain('maxLength="40"');
  expect(form).toContain("https://gedeon.example/fr/work/…");
  expect(form).toContain("Créer le projet");
});
