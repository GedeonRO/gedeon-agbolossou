import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { VisitSummary } from "@/lib/admin/visits";
import { BarList } from "./bar-list";
import { PeriodTabs } from "./period-tabs";
import { StatTiles } from "./stat-tiles";
import { VisitList } from "./visit-list";
import { VisitsChart } from "./visits-chart";

const html = (node: ReactNode) => renderToStaticMarkup(node);

test("tiles show the totals", () => {
  const out = html(
    <StatTiles totals={{ visitors: 128, visits: 164, pageviews: 402, avgDurationMs: 130_000, cvDownloads: 9 }} />,
  );
  for (const text of ["Visiteurs", "128", "Visites", "164", "Pages vues", "402", "2 min 10", "CV téléchargés", "9"])
    expect(out).toContain(text);
  expect(out).toContain("une personne venue deux jours différents compte deux fois");
});

test("period tabs link to each period and mark the current one", () => {
  const out = html(<PeriodTabs base="/porte-test-123" current="30d" />);
  for (const text of ["Aujourd&#x27;hui", "7 jours", "30 jours", "Tout"]) expect(out).toContain(text);
  expect(out).toContain('href="/porte-test-123?p=today"');
  expect(out).toMatch(/aria-current="page"[^>]*>30 jours/);
  expect(out.match(/aria-current/g)).toHaveLength(1);
  expect(html(<PeriodTabs base="/x/visites" current="7d" extra={{ lien: "acme" }} />)).toContain(
    "p=all&amp;lien=acme",
  );
});

test("the chart draws one bar per point and describes itself", () => {
  const series = [0, 3, 1].map((visits, i) => ({ start: new Date(Date.UTC(2026, 11, 28 + i)), visits }));
  const out = html(<VisitsChart series={series} bucket="day" />);
  expect(out.match(/<rect/g)).toHaveLength(3);
  expect(out).toContain('role="img"');
  expect(out).toContain("29 déc. : 3 visites");
  expect(out).toContain("30 déc. : 1 visite<");
});

test("an hourly chart names its hours", () => {
  const series = [2, 1].map((visits, i) => ({ start: new Date(Date.UTC(2026, 11, 30, 14 + i)), visits }));
  const out = html(<VisitsChart series={series} bucket="hour" />);
  expect(out).toContain("14 h : 2 visites");
  expect(out).toContain("15 h : 1 visite<");
});

test("the axis stops just above the tallest bar, on round numbers", () => {
  const chart = (max: number) => html(<VisitsChart series={[{ start: new Date("2026-12-30T00:00:00Z"), visits: max }]} bucket="day" />);
  const ticks = (out: string) => [...out.matchAll(/data-tick="(\d+)"/g)].map((match) => Number(match[1]));
  expect(ticks(chart(1))).toEqual([2, 1]);
  expect(ticks(chart(3))).toEqual([4, 2]);
  expect(ticks(chart(11))).toEqual([12, 6]);
  expect(ticks(chart(25))).toEqual([30, 15]);
  expect(ticks(chart(130))).toEqual([160, 80]);
});

test("lists show their rows or say they are empty", () => {
  const out = html(
    <BarList
      title="Provenance"
      items={[
        { label: "LinkedIn", value: 61 },
        { label: "Direct", value: 40 },
      ]}
    />,
  );
  expect(out).toContain("LinkedIn");
  expect(out).toContain("61");
  expect(html(<BarList title="Provenance" items={[]} />)).toContain("Pas encore de données");
  expect(html(<VisitsChart series={[]} bucket="day" />)).toContain("Pas encore de données");
});

test("a list row can show its own text for the value, and a note", () => {
  const out = html(
    <BarList title="Sections" max={1} items={[{ label: "Projets", value: 0.5, display: "50 %", note: "Lomé, Kara" }]} />,
  );
  expect(out).toContain("50 %");
  expect(out).toContain("Lomé, Kara");
  expect(out).toContain("width:50%");
});

test("a visit row tells where, what, how and through which link", () => {
  const row: VisitSummary = {
    id: "11111111-1111-4111-8111-111111111111",
    startedAt: new Date("2026-12-30T14:02:00Z"),
    country: "FR",
    city: "Paris",
    device: "mobile",
    os: "iOS",
    source: "LinkedIn",
    ref: null,
    refLabel: null,
    durationMs: 180_000,
    steps: ["Accueil", "Boble", "CV FR"],
  };
  const now = new Date("2026-12-30T15:20:00Z");
  const out = html(<VisitList visits={[row]} base="/porte-test-123" now={now} />);
  for (const text of ["14:02", "Paris, FR", "iPhone", "via LinkedIn", "Accueil → Boble → CV FR", "3 min"])
    expect(out).toContain(text);
  expect(out).toContain('href="/porte-test-123/visites/11111111-1111-4111-8111-111111111111"');
  expect(html(<VisitList visits={[{ ...row, ref: "acme", refLabel: "Acme" }]} base="/x" now={now} />)).toContain(
    "lien « Acme »",
  );
  expect(html(<VisitList visits={[{ ...row, ref: "xyz", refLabel: null }]} base="/x" now={now} />)).toContain(
    "lien non enregistré « xyz »",
  );
  expect(html(<VisitList visits={[{ ...row, city: null, country: null }]} base="/x" now={now} />)).toContain(
    "Lieu inconnu",
  );
  expect(html(<VisitList visits={[{ ...row, city: null }]} base="/x" now={now} />)).toContain("France");
  expect(html(<VisitList visits={[]} base="/x" now={now} />)).toContain("Pas encore de données");
});
