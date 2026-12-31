import { expect, test } from "vitest";
import type { EventName } from "@/lib/tracking/protocol";
import {
  countryName,
  deviceLabel,
  eventLabel,
  formatClock,
  formatCount,
  formatDay,
  formatDuration,
  formatWhen,
  languageName,
  pageLabel,
  sectionLabel,
} from "./labels";

test("pages", () => {
  expect(pageLabel("home", null)).toBe("Accueil");
  expect(pageLabel("project", "boble")).toBe("Boble");
  expect(pageLabel("project", "disparu")).toBe("disparu");
  expect(pageLabel("other", null)).toBe("Autre page");
});

test.each([
  ["cv_download", { lang: "fr" }, "CV FR"],
  ["email_copy", {}, "E-mail copié"],
  ["email_open", {}, "E-mail ouvert"],
  ["social_click", { network: "linkedin" }, "LinkedIn"],
  ["social_click", { network: "github" }, "GitHub"],
  ["social_click", { network: "x" }, "X"],
  ["project_open", { slug: "kory" }, "Projet Kory"],
  ["project_link", { slug: "boble", label: "Site" }, "Lien Boble : Site"],
  ["project_link", { slug: "boble" }, "Lien Boble"],
  ["lang_switch", { to: "en" }, "Langue EN"],
  ["section_view", { section: "about" }, "Section À propos"],
])("%s %o → %s", (name, props, label) => expect(eventLabel(name as EventName, props)).toBe(label));

test("an event without its detail still gets a label", () => {
  expect(eventLabel("cv_download", {})).toBe("CV");
  expect(eventLabel("social_click", {})).toBe("Réseau social");
  expect(eventLabel("project_open", {})).toBe("Projet");
  expect(eventLabel("lang_switch", {})).toBe("Langue");
});

test("sections, devices, countries", () => {
  expect(["work", "about", "expertise", "stack", "contact"].map(sectionLabel)).toEqual([
    "Projets",
    "À propos",
    "Expertise",
    "Stack",
    "Contact",
  ]);
  expect(deviceLabel("mobile", "iOS")).toBe("iPhone");
  expect(deviceLabel("tablet", "iOS")).toBe("iPad");
  expect(deviceLabel("desktop", "macOS")).toBe("Mac");
  expect(deviceLabel("mobile", "Android")).toBe("Android");
  expect(deviceLabel("desktop", "Windows")).toBe("Windows");
  expect(deviceLabel("desktop", null)).toBe("Ordinateur");
  expect(deviceLabel("mobile", null)).toBe("Mobile");
  expect(deviceLabel("tablet", null)).toBe("Tablette");
  expect(countryName("TG")).toBe("Togo");
  expect(countryName(null)).toBe("Inconnu");
  expect(countryName("not a code")).toBe("not a code");
});

test.each([
  [0, "0 s"],
  [45_400, "45 s"],
  [180_000, "3 min"],
  [130_000, "2 min 10"],
  [3_900_000, "1 h 05"],
])("formatDuration(%i) → %s", (ms, text) => expect(formatDuration(ms)).toBe(text));

test("formatWhen", () => {
  const now = new Date("2026-12-30T15:20:00Z");
  expect(formatWhen(new Date("2026-12-30T14:02:00Z"), now)).toBe("14:02");
  expect(formatWhen(new Date("2026-12-29T09:05:00Z"), now)).toBe("29 déc. 09:05");
});

test("formatCount groups thousands the French way", () => {
  expect(formatCount(9)).toBe("9");
  expect(formatCount(1284)).toBe("1\u202f284");
});

test("languageName", () => {
  expect(languageName("fr")).toBe("Français");
  expect(languageName("en")).toBe("Anglais");
  expect(languageName("not a language")).toBe("not a language");
});

test("formatDay and formatClock are absolute, in UTC", () => {
  expect(formatDay(new Date("2026-12-30T09:10:05Z"))).toBe("30 déc. 2026");
  expect(formatClock(new Date("2026-12-30T09:10:05Z"))).toBe("09:10:05");
});

// Event details come from the browser, so anyone can send any word. Words that
// name something every JavaScript object has ("constructor", "toString"…) must
// stay plain text: a label that is not a string breaks the page that shows it.
test("a detail named like a built-in property is shown as it came", () => {
  for (const word of ["constructor", "toString", "valueOf", "hasOwnProperty", "__proto__"]) {
    expect(eventLabel("social_click", { network: word })).toBe(word);
    expect(sectionLabel(word)).toBe(word);
    expect(eventLabel("section_view", { section: word })).toBe(`Section ${word}`);
    expect(eventLabel("project_open", { slug: word })).toBe(`Projet ${word}`);
    expect(pageLabel("project", word)).toBe(word);
  }
});

test("names from the database win, then the code's, then the address", () => {
  const names = new Map([
    ["boble", "Boble 2"],
    ["nouveau", "Nouveau projet"],
  ]);
  expect(pageLabel("project", "boble", names)).toBe("Boble 2");
  expect(pageLabel("project", "nouveau", names)).toBe("Nouveau projet");
  expect(pageLabel("project", "kory", names)).toBe("Kory");
  expect(pageLabel("project", "disparu", names)).toBe("disparu");
  expect(eventLabel("project_open", { slug: "nouveau" }, names)).toBe("Projet Nouveau projet");
  expect(eventLabel("project_link", { slug: "nouveau", label: "site" }, names)).toBe("Lien Nouveau projet : site");
});
