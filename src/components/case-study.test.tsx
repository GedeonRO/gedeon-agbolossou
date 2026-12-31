import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { dictionary } from "@/content/dictionary";
import { projects } from "@/content/projects";
import { CaseStudy } from "./case-study";

const boble = projects[0];
const kory = projects[1];
const t = dictionary.fr;

test("a full project shows its name, tagline, figures and next project", () => {
  const html = renderToStaticMarkup(<CaseStudy project={boble} next={kory} index={0} lang="fr" t={t} />);

  expect(html).toContain(boble.name);
  expect(html).toContain(boble.metrics[0].label.fr);
  expect(html).toContain(t.caseStudy.highlights);
  expect(html).toContain(`/fr/work/${kory.slug}`);
  expect(html).toContain(kory.name);
});

test("a project without figures or highlights shows neither section", () => {
  const bare = { ...boble, metrics: [], highlights: { fr: [], en: [] } };
  const html = renderToStaticMarkup(<CaseStudy project={bare} next={kory} index={0} lang="fr" t={t} />);

  expect(html).toContain(boble.name);
  expect(html).not.toContain(t.caseStudy.highlights);
  expect(html).not.toContain("<dl class=\"grid grid-cols-2 gap-px");
  // The technologies do not depend on the technical points.
  expect(html).toContain(`aria-label="${t.work.stack}"`);
  for (const tech of boble.stack) expect(html).toContain(`>${tech}</li>`);
});

test("two items with the same text do not collide", () => {
  const twice = {
    ...boble,
    stack: ["React", "React"],
    built: { fr: ["Même point", "Même point"], en: ["Same", "Same"] },
  };
  const errors: unknown[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => errors.push(args);
  try {
    renderToStaticMarkup(<CaseStudy project={twice} next={kory} index={0} lang="fr" t={t} />);
  } finally {
    console.error = original;
  }
  expect(errors).toEqual([]);
});
