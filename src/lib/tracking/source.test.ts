import { expect, test } from "vitest";
import { classifySource } from "./source";

const site = "gedeon.example";
const from = (referrer: string | null, extra = {}) =>
  classifySource({ ref: null, utmSource: null, referrer, siteHost: site, ...extra });

test("a personalized link wins over everything", () =>
  expect(from("https://www.linkedin.com/feed/", { ref: "acme", utmSource: "x" })).toEqual({
    source: "Lien personnalisé",
    referrerHost: "linkedin.com",
  }));

test("utm_source comes next", () => {
  expect(from("https://news.ycombinator.com/", { utmSource: "linkedin" }).source).toBe("LinkedIn");
  expect(from(null, { utmSource: "newsletter" }).source).toBe("Newsletter");
});

test.each([
  ["https://www.linkedin.com/feed/", "LinkedIn"],
  ["https://lnkd.in/abc", "LinkedIn"],
  ["https://www.google.fr/", "Google"],
  ["https://github.com/GedeonRO", "GitHub"],
  ["https://t.co/xyz", "X"],
  ["https://l.facebook.com/l.php", "Facebook"],
  ["https://l.instagram.com/", "Instagram"],
  ["https://web.whatsapp.com/", "WhatsApp"],
  ["https://www.bing.com/search", "Bing"],
  ["https://duckduckgo.com/", "DuckDuckGo"],
  ["https://blog.example.org/post", "blog.example.org"],
  // Android apps announce themselves with their package name instead of a web address.
  ["android-app://com.linkedin.android/", "LinkedIn"],
])("%s → %s", (referrer, source) => expect(from(referrer).source).toBe(source));

test("nothing, garbage or the site itself is Direct", () => {
  expect(from(null)).toEqual({ source: "Direct", referrerHost: null });
  expect(from("not a url")).toEqual({ source: "Direct", referrerHost: null });
  expect(from(`https://${site}/fr`)).toEqual({ source: "Direct", referrerHost: null });
});
