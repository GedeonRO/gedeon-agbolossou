"use server";

import "server-only";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { projects as codeProjects } from "@/content/projects";
import { getDb } from "@/db/client";
import { CONTENT_TAG } from "@/lib/content/cached";
import { isSectionKey } from "@/lib/content/sections";
import type { FieldError } from "@/lib/content/shape";
import {
  createProject,
  deleteDraft,
  discardDraft,
  importProjects,
  listProjects,
  moveProject,
  publishProject,
  resetSection,
  saveDraft,
  saveSection,
  setHidden,
} from "@/lib/content/store";
import { requireAdmin } from "./auth";
import { adminHref } from "./config";

// What a form gets back: nothing to say, or a message and the fields to fix.
export type SaveState = { ok: true } | { ok: false; message: string; errors?: FieldError[] };

const DB_UNCONFIGURED = "Base de données non configurée.";
const DB_UNREACHABLE = "Base de données injoignable. Réessaie dans un instant.";
const TO_FIX = "Certains champs sont à corriger.";

const failed = (message: string, errors?: FieldError[]): SaveState => ({ ok: false, message, ...(errors ? { errors } : {}) });

// The public site reads its content through one cache entry; expiring it makes
// the next visit show what was just saved. Then this admin page is refreshed.
function published(): SaveState {
  updateTag(CONTENT_TAG);
  refresh();
  return { ok: true };
}

// Saves the texts of one part of the home page. Live at once.
export async function saveSectionAction(key: string, input: unknown): Promise<SaveState> {
  await requireAdmin();
  if (!isSectionKey(key)) return failed("Rubrique inconnue.");
  const db = getDb();
  if (!db) return failed(DB_UNCONFIGURED);

  try {
    const result = await saveSection(db, key, input);
    if (!result.ok) return failed(TO_FIX, result.errors);
  } catch (error) {
    console.error("saveSection", error instanceof Error ? error.name : error);
    return failed(DB_UNREACHABLE);
  }
  return published();
}

// Back to the texts written in the code.
export async function resetSectionAction(key: string): Promise<SaveState> {
  await requireAdmin();
  if (!isSectionKey(key)) return failed("Rubrique inconnue.");
  const db = getDb();
  if (!db) return failed(DB_UNCONFIGURED);

  try {
    await resetSection(db, key);
  } catch (error) {
    console.error("resetSection", error instanceof Error ? error.name : error);
    return failed(DB_UNREACHABLE);
  }
  return published();
}

// --- Projects -------------------------------------------------------------

const PROJECT_ERRORS = {
  name: "Donne un nom (60 caractères au plus).",
  slug: "Adresse : minuscules, chiffres et tirets, 2 à 40 caractères.",
  taken: "Cette adresse existe déjà.",
} as const;

const field = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

// For the buttons of the list, which have nowhere to show an error: the
// refreshed page says what happened (the row is unchanged, or the database
// notice shows).
async function quietly(name: string, work: (db: NonNullable<ReturnType<typeof getDb>>) => Promise<unknown>) {
  const db = getDb();
  try {
    if (db) await work(db);
  } catch (error) {
    console.error(name, error instanceof Error ? error.name : error);
  }
}

// Copies the projects written in the code into the database, once: from then
// on the site shows the database's.
export async function importProjectsAction(): Promise<void> {
  await requireAdmin();
  await quietly("importProjects", (db) => importProjects(db, codeProjects));
  updateTag(CONTENT_TAG);
  refresh();
}

// Starts a project as a draft and opens its form.
export async function createProjectAction(_previous: SaveState | null, formData: FormData): Promise<SaveState> {
  await requireAdmin();
  const db = getDb();
  if (!db) return failed(DB_UNCONFIGURED);

  const slug = field(formData, "slug");
  try {
    // While the table is empty the site shows the code's projects. A lone
    // draft would end that and leave the site with none.
    if ((await listProjects(db)).length === 0) return failed("Importe d'abord les projets du site.");
    const result = await createProject(db, { name: field(formData, "name"), slug });
    if (!result.ok) return failed(PROJECT_ERRORS[result.error]);
  } catch (error) {
    console.error("createProject", error instanceof Error ? error.name : error);
    return failed(DB_UNREACHABLE);
  }
  redirect(adminHref(`/projets/${slug}`));
}

export async function moveProjectAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const delta = field(formData, "delta") === "-1" ? -1 : field(formData, "delta") === "1" ? 1 : null;
  if (delta !== null) await quietly("moveProject", (db) => moveProject(db, field(formData, "slug"), delta));
  updateTag(CONTENT_TAG);
  refresh();
}

export async function setHiddenAction(formData: FormData): Promise<void> {
  await requireAdmin();
  await quietly("setHidden", (db) => setHidden(db, field(formData, "slug"), field(formData, "hidden") === "1"));
  updateTag(CONTENT_TAG);
  refresh();
}

// Only a project that was never published can be deleted; the store checks.
export async function deleteDraftAction(formData: FormData): Promise<void> {
  await requireAdmin();
  await quietly("deleteDraft", (db) => deleteDraft(db, field(formData, "slug")));
  updateTag(CONTENT_TAG);
  redirect(adminHref("/projets"));
}

// --- One project's form -----------------------------------------------------

// `saved`: the draft was stored even though the action could not finish.
export type ProjectSaveState =
  | { ok: true; slug: string }
  | { ok: false; message: string; errors?: FieldError[]; saved?: true };

const DRAFT_ERRORS = {
  missing: "Ce projet n'existe plus.",
  slug: PROJECT_ERRORS.slug,
  taken: PROJECT_ERRORS.taken,
  fixed: "L'adresse d'un projet publié ne change plus.",
} as const;

const refused = (message: string, errors?: FieldError[]): ProjectSaveState => ({ ok: false, message, ...(errors ? { errors } : {}) });

type Draft = Awaited<ReturnType<typeof saveDraft>>;
const draftRefusal = (result: Exclude<Draft, { ok: true }>): ProjectSaveState =>
  "errors" in result ? refused(TO_FIX, result.errors) : refused(DRAFT_ERRORS[result.error]);

// Stores what the form holds, complete or not. Nothing changes on the site.
// `newSlug` moves the project to another address, before its first publication.
export async function saveDraftAction(slug: string, form: unknown, newSlug?: string): Promise<ProjectSaveState> {
  await requireAdmin();
  if (typeof slug !== "string") return refused(DRAFT_ERRORS.missing);
  const db = getDb();
  if (!db) return refused(DB_UNCONFIGURED);

  let stored: string;
  try {
    const result = await saveDraft(db, slug, form, typeof newSlug === "string" ? newSlug : undefined);
    if (!result.ok) return draftRefusal(result);
    stored = result.slug;
  } catch (error) {
    console.error("saveDraft", error instanceof Error ? error.name : error);
    return refused(DB_UNREACHABLE);
  }
  // The address changed: the form's page moves with the project.
  if (stored !== slug) redirect(adminHref(`/projets/${stored}`));
  refresh();
  return { ok: true, slug: stored };
}

// Stores the draft, then makes it the published version if it has everything
// the public page needs. Refused, the draft stays stored and the answer lists
// what is missing.
export async function publishProjectAction(slug: string, form: unknown): Promise<ProjectSaveState> {
  await requireAdmin();
  if (typeof slug !== "string") return refused(DRAFT_ERRORS.missing);
  const db = getDb();
  if (!db) return refused(DB_UNCONFIGURED);

  let missing: FieldError[] | null = null;
  try {
    const stored = await saveDraft(db, slug, form);
    if (!stored.ok) return draftRefusal(stored);
    const result = await publishProject(db, slug, new Date());
    if (!result.ok) {
      if (!("errors" in result)) return refused(DRAFT_ERRORS.missing);
      missing = result.errors;
    }
  } catch (error) {
    console.error("publishProject", error instanceof Error ? error.name : error);
    return refused(DB_UNREACHABLE);
  }

  if (missing) {
    refresh();
    return { ok: false, message: "Il manque des éléments pour publier.", errors: missing, saved: true };
  }
  updateTag(CONTENT_TAG);
  refresh();
  return { ok: true, slug };
}

// The draft takes the published version back.
export async function discardDraftAction(slug: string): Promise<ProjectSaveState> {
  await requireAdmin();
  if (typeof slug !== "string") return refused(DRAFT_ERRORS.missing);
  const db = getDb();
  if (!db) return refused(DB_UNCONFIGURED);

  try {
    await discardDraft(db, slug);
  } catch (error) {
    console.error("discardDraft", error instanceof Error ? error.name : error);
    return refused(DB_UNREACHABLE);
  }
  refresh();
  return { ok: true, slug };
}
