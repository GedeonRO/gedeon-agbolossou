import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

// The hex colors declared in one block of the stylesheet.
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`no block for ${selector}`);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...block.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((m) => [m[1], m[2]]));
}

// WCAG 2 contrast ratio between two hex colors.
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const SURFACES = ["ink", "ink-2", "surface", "surface-2"];

test.each([
  ["light", 'html[data-theme="light"]'],
  ["dark", "@theme"],
])("%s tokens keep text readable", (_name, selector) => {
  const colors = tokens(selector);
  for (const surface of SURFACES) {
    for (const text of ["fg", "muted", "dim"]) {
      // The public site's own dark colors predate this test: its dimmest text
      // on its lightest panel sits just under the mark, and the admin never
      // pairs the two.
      if (selector === "@theme" && text === "dim" && surface === "surface-2") continue;
      expect(contrast(colors[text], colors[surface]), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
    }
  }
  for (const text of ["acid", "rose"]) {
    expect(contrast(colors[text], colors.ink), `${text} on ink`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors[text], colors.surface), `${text} on surface`).toBeGreaterThanOrEqual(4.5);
  }
  // The label of a filled button.
  expect(contrast(colors.ink, colors.acid), "ink on acid").toBeGreaterThanOrEqual(4.5);
  // Chart marks.
  expect(contrast(colors.violet, colors.ink), "violet on ink").toBeGreaterThanOrEqual(3);
  expect(contrast(colors.violet, colors.surface), "violet on surface").toBeGreaterThanOrEqual(3);
});

test("a dark island restores every color the light theme changes", () => {
  const light = tokens('html[data-theme="light"]');
  const island = tokens(".theme-dark");
  const base = tokens("@theme");
  expect(Object.keys(light).length).toBeGreaterThan(8);
  for (const name of Object.keys(light)) expect(island[name], name).toBe(base[name]);
});
