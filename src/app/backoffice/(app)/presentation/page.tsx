import { Suspense } from "react";
import { SectionForm } from "@/components/admin/section-form";
import { getDb } from "@/db/client";
import { requireAdmin } from "@/lib/admin/auth";
import { SECTION_KEYS, SECTIONS, parseSection, sectionDefaults, type SectionKey, type SectionOverrides } from "@/lib/content/sections";
import { parsePair, type Pair } from "@/lib/content/shape";
import { readSections } from "@/lib/content/store";

// Waits for the session check on the server; see the note in backoffice/layout.tsx.
export const instant = false;

async function loadSections() {
  const db = getDb();
  if (!db) return { status: "unconfigured" as const };
  try {
    return { status: "ready" as const, overrides: await readSections(db) };
  } catch (error) {
    console.error("sections", error instanceof Error ? error.name : error);
    return { status: "unreachable" as const };
  }
}

// What the form starts from: the saved text when there is one. A saved text
// that no longer passes the rules (they changed since) is still shown, so it
// can be fixed; the site shows the code's text meanwhile.
function startingTexts(key: SectionKey, overrides: SectionOverrides): Pair {
  const stored = overrides[key];
  if (stored === undefined) return sectionDefaults(key);
  const strict = parseSection(key, stored);
  if (strict.ok) return strict.value;
  const loose = parsePair(SECTIONS[key].shape, stored, "draft");
  return loose.ok ? loose.value : sectionDefaults(key);
}

async function Presentation() {
  await requireAdmin();
  const data = await loadSections();

  return (
    <>
      <h1 className="font-display text-3xl font-semibold tracking-tight">Présentation</h1>
      <p className="mt-3 max-w-prose text-muted">
        Les textes de la page d&apos;accueil, en français et en anglais. Ce que tu enregistres est en ligne tout de
        suite.
      </p>

      {data.status === "ready" ? (
        <div className="mt-8 border-t border-line">
          {SECTION_KEYS.map((key) => (
            <SectionForm
              key={key}
              sectionKey={key}
              title={SECTIONS[key].title}
              shape={SECTIONS[key].shape}
              initial={startingTexts(key, data.overrides)}
              defaults={sectionDefaults(key)}
              edited={data.overrides[key] !== undefined}
            />
          ))}
        </div>
      ) : (
        <p className="mt-8 text-muted">
          {data.status === "unconfigured"
            ? "Base de données non configurée."
            : "Base de données injoignable. Recharge la page dans un instant."}
        </p>
      )}
    </>
  );
}

export default function PresentationPage() {
  return (
    <Suspense fallback={null}>
      <Presentation />
    </Suspense>
  );
}
