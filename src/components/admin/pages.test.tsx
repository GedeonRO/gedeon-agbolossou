import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { LinkRow } from "@/lib/admin/links";
import type { VisitDetail } from "@/lib/admin/visits";
import { LinkTable } from "./link-table";
import { Pagination } from "./pagination";
import { VisitTimeline } from "./visit-timeline";

const html = (node: ReactNode) => renderToStaticMarkup(node);
const at = (time: string) => new Date(`2026-12-30T${time}Z`);

// The LinkedIn visit of the seed data: home with two sections and a CV download, then Boble.
const detail: VisitDetail = {
  id: "11111111-1111-4111-8111-111111111111",
  startedAt: at("09:10:00"),
  lastSeenAt: at("09:13:00"),
  country: "FR",
  region: "IDF",
  city: "Paris",
  device: "mobile",
  os: "iOS",
  browser: "Safari",
  browserLang: "fr-FR",
  source: "LinkedIn",
  referrerHost: "linkedin.com",
  utmSource: null,
  utmMedium: null,
  utmCampaign: null,
  ref: null,
  refLabel: null,
  landingPath: "/fr",
  lang: "fr",
  durationMs: 180_000,
  steps: ["Accueil", "CV FR", "Boble"],
  timeline: [
    { kind: "page", at: at("09:10:00"), label: "Accueil", path: "/fr", durationMs: 60_000 },
    { kind: "event", at: at("09:10:05"), label: "Section Projets" },
    { kind: "event", at: at("09:10:20"), label: "Section À propos" },
    { kind: "event", at: at("09:10:40"), label: "CV FR" },
    { kind: "page", at: at("09:11:00"), label: "Boble", path: "/fr/work/boble", durationMs: 120_000 },
  ],
};

test("the timeline shows everything known and the journey in order", () => {
  const out = html(<VisitTimeline visit={detail} />);
  for (const text of ["Paris", "France", "iPhone", "Safari", "fr-FR", "LinkedIn", "linkedin.com", "/fr"])
    expect(out).toContain(text);
  const order = ["Accueil", "Section Projets", "CV FR", "Boble"].map((label) => out.indexOf(label));
  expect(order).toEqual([...order].sort((a, b) => a - b));
  expect(order.every((position) => position >= 0)).toBe(true);
  expect(out).toContain("1 min");
  expect(out).toContain("2 min");
  expect(out).toContain("09:10:40");
});

test("the timeline names the personalized link and the campaign when there is one", () => {
  const out = html(
    <VisitTimeline visit={{ ...detail, ref: "acme", refLabel: "Acme", utmSource: "cv", utmCampaign: "hiver" }} />,
  );
  expect(out).toContain("lien « Acme »");
  expect(out).toContain("cv");
  expect(out).toContain("hiver");
  expect(html(<VisitTimeline visit={detail} />)).not.toContain("Campagne");
});

test("the link table shows the address, the count and unopened links", () => {
  const links: LinkRow[] = [
    {
      slug: "acme",
      label: "Acme",
      createdAt: new Date("2026-12-20T10:00:00Z"),
      visits: 2,
      lastOpenedAt: new Date("2026-12-30T10:00:00Z"),
    },
    {
      slug: "jamais",
      label: "Jamais ouvert",
      createdAt: new Date("2026-12-29T10:00:00Z"),
      visits: 0,
      lastOpenedAt: null,
    },
  ];
  const out = html(
    <LinkTable
      links={links}
      siteUrl="https://gedeon.example"
      base="/porte-test-123"
      now={new Date("2026-12-30T15:20:00Z")}
      archive={async () => {}}
    />,
  );
  expect(out).toContain("https://gedeon.example/?ref=acme");
  expect(out).toContain('href="/porte-test-123/visites?p=all&amp;lien=acme"');
  expect(out).toContain("Jamais ouvert");
  expect(out).toContain("Pas encore ouvert");
  expect(out).toContain("Copier");
  expect(out).toContain("Archiver");
  expect(
    html(
      <LinkTable links={[]} siteUrl="https://gedeon.example" base="/x" now={new Date()} archive={async () => {}} />,
    ),
  ).toContain("Aucun lien pour l&#x27;instant");
});

test("pagination tells where we are and links to the neighbours", () => {
  const middle = html(<Pagination base="/x/visites" query={{ p: "30d", lien: "acme" }} page={2} pageSize={50} total={164} />);
  expect(middle).toContain("51–100 sur 164");
  expect(middle).toContain('href="/x/visites?p=30d&amp;lien=acme&amp;page=1"');
  expect(middle).toContain('href="/x/visites?p=30d&amp;lien=acme&amp;page=3"');
  const last = html(<Pagination base="/x/visites" query={{ p: "7d" }} page={4} pageSize={50} total={164} />);
  expect(last).toContain("151–164 sur 164");
  expect(last).not.toContain("page=5");
  const only = html(<Pagination base="/x/visites" query={{ p: "7d" }} page={1} pageSize={50} total={12} />);
  expect(only).toContain("1–12 sur 12");
  expect(only).not.toContain("href=");
  expect(html(<Pagination base="/x/visites" query={{ p: "7d" }} page={1} pageSize={50} total={0} />)).toBe("");
});
