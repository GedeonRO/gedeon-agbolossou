import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ChoiceGroup, nextChoice } from "./choice-group";

const options = [
  { value: "screen", label: "Écran" },
  { value: "phones", label: "Téléphones" },
  { value: "none", label: "Aucun" },
];
const html = renderToStaticMarkup(
  <ChoiceGroup id="display" legend="Affichage principal" value="phones" options={options} onChange={() => {}} />,
);
const radios = html.match(/<button[^>]*role="radio"[^>]*>/g) ?? [];

test("a choice is a group of drawn options, not the browser's radio buttons", () => {
  expect(html).not.toContain("<input");
  const group = html.match(/<[a-z]+[^>]*role="radiogroup"[^>]*>/)?.[0] ?? "";
  expect(group).toContain('id="display"');
  expect(group).toContain('aria-labelledby="display-legend"');
  expect(html).toMatch(/<[a-z0-9]+[^>]*id="display-legend"[^>]*>Affichage principal</);
  expect(radios).toHaveLength(3);
  for (const each of radios) expect(each).toContain('type="button"');
});

test("only the chosen option is checked, and Tab stops on it alone", () => {
  expect(radios[1]).toContain('aria-checked="true"');
  expect(radios[1]).toContain('tabindex="0"');
  for (const other of [radios[0], radios[2]]) {
    expect(other).toContain('aria-checked="false"');
    expect(other).toContain('tabindex="-1"');
  }
});

test("the arrow keys go round the options, Home and End go to the ends", () => {
  const values = ["screen", "phones", "none"];
  expect(nextChoice(values, "phones", "ArrowRight")).toBe("none");
  expect(nextChoice(values, "none", "ArrowDown")).toBe("screen");
  expect(nextChoice(values, "screen", "ArrowLeft")).toBe("none");
  expect(nextChoice(values, "phones", "ArrowUp")).toBe("screen");
  expect(nextChoice(values, "phones", "Home")).toBe("screen");
  expect(nextChoice(values, "phones", "End")).toBe("none");
  expect(nextChoice(values, "phones", "a")).toBeNull();
  expect(nextChoice(values, "phones", "Tab")).toBeNull();
});
