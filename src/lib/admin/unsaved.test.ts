import { expect, test } from "vitest";
import { anyUnsaved, holdUnsaved, inAppLeave, subscribeUnsaved } from "./unsaved";

const HERE = "https://gedeon.example/porte-test-123/projets/boble";
const click = (href: string | null, more: Partial<Parameters<typeof inAppLeave>[0]> = {}) =>
  inAppLeave({ href, target: null, download: false, button: 0, modified: false, defaultPrevented: false, ...more }, HERE);

test("a plain click on a link to another page of the site is a leave", () => {
  expect(click("/porte-test-123/visites")).toBe("/porte-test-123/visites");
  expect(click("https://gedeon.example/porte-test-123/projets?page=2#bas")).toBe("/porte-test-123/projets?page=2#bas");
  expect(click("../liens")).toBe("/porte-test-123/liens");
});

test("what keeps the page, or is asked about by the browser itself, is not", () => {
  expect(click(null)).toBeNull();
  // The same page, or a place in it.
  expect(click("/porte-test-123/projets/boble")).toBeNull();
  expect(click("#p-name")).toBeNull();
  // Another tab or window, a download, another button, a modifier key.
  expect(click("/porte-test-123/visites", { target: "_blank" })).toBeNull();
  expect(click("/porte-test-123/visites", { download: true })).toBeNull();
  expect(click("/porte-test-123/visites", { button: 1 })).toBeNull();
  expect(click("/porte-test-123/visites", { modified: true })).toBeNull();
  expect(click("/porte-test-123/visites", { defaultPrevented: true })).toBeNull();
  // Another site: the browser's own question covers it.
  expect(click("https://github.com/")).toBeNull();
  expect(click("mailto:a@b.example")).toBeNull();
  // "_self" is this tab.
  expect(click("/porte-test-123/visites", { target: "_self" })).toBe("/porte-test-123/visites");
});

test("the forms say when they hold unsaved text, and when they no longer do", () => {
  const seen: boolean[] = [];
  const stop = subscribeUnsaved(() => seen.push(anyUnsaved()));
  expect(anyUnsaved()).toBe(false);
  const first = holdUnsaved();
  const second = holdUnsaved();
  expect(anyUnsaved()).toBe(true);
  first();
  first(); // released twice by mistake: counted once
  expect(anyUnsaved()).toBe(true);
  second();
  expect(anyUnsaved()).toBe(false);
  expect(seen).toEqual([true, false]);
  stop();
});
