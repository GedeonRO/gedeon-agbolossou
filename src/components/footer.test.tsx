import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { dictionary } from "@/content/dictionary";
import { Footer } from "./footer";

const cache = vi.hoisted(() => ({ lives: [] as string[] }));
vi.mock("next/cache", () => ({ cacheLife: (profile: string) => cache.lives.push(profile) }));

// Every public page shows the footer. A page is renewed as often as its
// shortest-lived part: left to the default, the year made every page read the
// database again every fifteen minutes.
test("the year is kept for days", async () => {
  const html = renderToStaticMarkup(await Footer({ t: dictionary.fr.footer }));
  expect(html).toContain(String(new Date().getFullYear()));
  expect(cache.lives).toEqual(["days"]);
});
