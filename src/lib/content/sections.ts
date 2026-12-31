// The parts of the home page whose texts can be edited in the admin. Each one
// stores only its editable fields; interface labels (buttons, menu entries,
// small headings) always come from the code.

import { dictionary, type Dictionary } from "@/content/dictionary";
import type { Locale } from "@/lib/i18n";
import { parsePair, type ListShape, type ObjectShape, type Pair, type ParseResult, type Shape, type TextShape } from "./shape";

export const SECTION_KEYS = ["meta", "hero", "terminal", "stats", "work", "about", "expertise", "stack", "contact"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

// What the database holds for each section: untrusted until parsed.
export type SectionOverrides = Partial<Record<SectionKey, unknown>>;

const text = (label: string, max: number, extra: Partial<TextShape> = {}): TextShape => ({ type: "text", label, max, ...extra });
const area = (label: string, max: number): TextShape => text(label, max, { area: true });
const object = (fields: Record<string, Shape>): ObjectShape => ({ type: "object", fields });
const list = (label: string, itemLabel: string, min: number, max: number, item: Shape): ListShape => ({
  type: "list",
  label,
  itemLabel,
  item,
  min,
  max,
});

// The item counts follow what the home page's layout can show: four figures,
// three facts, six fields of expertise (there are six icons).
export const SECTIONS: Record<SectionKey, { title: string; shape: ObjectShape }> = {
  meta: {
    title: "Référencement",
    shape: object({
      role: text("Rôle affiché", 120),
      description: area("Description pour les moteurs de recherche", 300),
    }),
  },
  hero: {
    title: "Accroche",
    shape: object({
      status: text("Badge de disponibilité (vide : pas de badge)", 120, { optional: true }),
      titleBefore: text("Titre, début", 120),
      titleAccent: text("Titre, fin mise en valeur", 120),
      intro: area("Introduction", 600),
    }),
  },
  terminal: {
    title: "Terminal",
    shape: object({
      lines: list(
        "Lignes",
        "une ligne",
        1,
        3,
        object({
          cmd: text("Commande", 60),
          out: list("Réponse", "une ligne de réponse", 1, 3, text("Ligne", 120)),
        }),
      ),
    }),
  },
  stats: {
    title: "Chiffres",
    shape: object({
      items: list("Chiffres", "un chiffre", 4, 4, object({ value: text("Valeur", 12), label: text("Libellé", 120) })),
    }),
  },
  work: {
    title: "Rubrique Projets",
    shape: object({ title: text("Titre", 120), intro: area("Introduction", 600) }),
  },
  about: {
    title: "À propos",
    shape: object({
      title: text("Titre", 120),
      bio: list("Paragraphes", "un paragraphe", 1, 5, area("Paragraphe", 1500)),
      facts: list("Repères", "un repère", 3, 3, object({ label: text("Libellé", 120), value: text("Valeur", 120) })),
      timeline: list(
        "Parcours",
        "une étape",
        1,
        8,
        object({
          period: text("Période", 120),
          title: text("Titre", 120),
          place: text("Lieu", 120),
          body: area("Texte", 600),
        }),
      ),
    }),
  },
  expertise: {
    title: "Expertise",
    shape: object({
      title: text("Titre", 120),
      intro: area("Introduction", 600),
      items: list("Domaines", "un domaine", 3, 6, object({ title: text("Titre", 120), body: area("Texte", 600) })),
    }),
  },
  stack: {
    title: "Stack",
    shape: object({
      title: text("Titre", 120),
      groups: list(
        "Groupes",
        "un groupe",
        1,
        8,
        object({
          label: text("Libellé", 120),
          items: list("Technologies", "une technologie", 1, 12, text("Nom", 40, { enOptional: true })),
        }),
      ),
    }),
  },
  contact: {
    title: "Contact",
    shape: object({
      titleBefore: text("Titre, début", 120),
      titleAccent: text("Titre, fin mise en valeur", 120),
      body: area("Texte", 600),
    }),
  },
};

export function isSectionKey(value: unknown): value is SectionKey {
  return typeof value === "string" && (SECTION_KEYS as readonly string[]).includes(value);
}

type Fields = Record<string, unknown>;

// The editable fields of one section as the dictionary holds them.
function fieldsOf(key: SectionKey, source: Dictionary): Fields {
  // The figures are a bare list in the dictionary; a shape needs named fields.
  if (key === "stats") return { items: source.stats };
  // The last line of the terminal lists the projects and is generated.
  if (key === "terminal") return { lines: source.terminal.lines.slice(0, -1) };
  const section: Fields = source[key];
  return Object.fromEntries(Object.keys(SECTIONS[key].shape.fields).map((field) => [field, section[field]]));
}

// The texts written in the code, in the form the admin edits.
export function sectionDefaults(key: SectionKey): Pair {
  const result = parsePair(SECTIONS[key].shape, { fr: fieldsOf(key, dictionary.fr), en: fieldsOf(key, dictionary.en) }, "draft");
  if (!result.ok) throw new Error(`The default texts of "${key}" break their own rules`);
  return result.value;
}

// A section is always saved complete, in both languages.
export function parseSection(key: SectionKey, input: unknown): ParseResult {
  return parsePair(SECTIONS[key].shape, input, "strict");
}

// The dictionary of one language: the code's, with the saved sections laid
// over it and the terminal's project line following the projects online. A
// saved section that no longer passes the rules is left out.
export function buildDictionary(
  lang: Locale,
  overrides: SectionOverrides,
  projectSlugs: string[],
  onInvalid?: (key: SectionKey) => void,
): Dictionary {
  const base = dictionary[lang];
  const saved: Partial<Record<SectionKey, Fields>> = {};
  for (const key of SECTION_KEYS) {
    if (overrides[key] === undefined) continue;
    const parsed = parseSection(key, overrides[key]);
    if (parsed.ok) saved[key] = parsed.value[lang] as Fields;
    else onInvalid?.(key);
  }

  // The stored fields were rebuilt from each section's shape, which mirrors the
  // dictionary's own structure: that is what makes these merges sound.
  const merged = <K extends Exclude<SectionKey, "stats" | "terminal">>(key: K): Dictionary[K] =>
    ({ ...base[key], ...saved[key] }) as Dictionary[K];

  const ownLines = (saved.terminal?.lines as Dictionary["terminal"]["lines"] | undefined) ?? base.terminal.lines.slice(0, -1);
  const projectLine = { cmd: base.terminal.lines.at(-1)?.cmd ?? "ls", out: [projectSlugs.map((slug) => `${slug}/`).join(" ")] };

  return {
    ...base,
    meta: merged("meta"),
    hero: merged("hero"),
    terminal: { ...base.terminal, lines: [...ownLines, projectLine] },
    stats: (saved.stats?.items as Dictionary["stats"] | undefined) ?? base.stats,
    work: merged("work"),
    about: merged("about"),
    expertise: merged("expertise"),
    stack: merged("stack"),
    contact: merged("contact"),
  };
}
