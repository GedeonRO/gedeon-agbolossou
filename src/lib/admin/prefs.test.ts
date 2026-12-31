import { expect, test } from "vitest";
import { THEME_SCRIPT } from "@/components/admin/theme-script";
import { NAV_KEY, parseNav, parseTheme, THEME_KEY } from "./prefs";

test("unknown values fall back to dark and open", () => {
  expect(parseTheme("light")).toBe("light");
  expect(parseTheme("dark")).toBe("dark");
  for (const value of [null, "", "LIGHT", "sepia"]) expect(parseTheme(value)).toBe("dark");

  expect(parseNav("collapsed")).toBe("collapsed");
  for (const value of [null, "", "closed", "open"]) expect(parseNav(value)).toBe("open");
});

// Runs the inline script against a stand-in for the page.
function run(storage: { getItem(key: string): string | null }) {
  const dataset: Record<string, string> = {};
  new Function("document", "localStorage", THEME_SCRIPT)({ documentElement: { dataset } }, storage);
  return dataset;
}

test("the script reads the two keys and sets both attributes", () => {
  const saved = new Map([
    [THEME_KEY, "light"],
    [NAV_KEY, "collapsed"],
  ]);
  expect(run({ getItem: (key) => saved.get(key) ?? null })).toEqual({ theme: "light", nav: "collapsed" });
  expect(run({ getItem: () => null })).toEqual({ theme: "dark", nav: "open" });
  expect(run({ getItem: () => "<script>" })).toEqual({ theme: "dark", nav: "open" });
});

test("a browser that refuses storage keeps the defaults", () => {
  const dataset = run({
    getItem: () => {
      throw new Error("denied");
    },
  });
  expect(dataset).toEqual({});
});

test("the script is safe to inline", () => {
  expect(THEME_SCRIPT).not.toContain("</");
  expect(THEME_SCRIPT).toContain(THEME_KEY);
  expect(THEME_SCRIPT).toContain(NAV_KEY);
});
