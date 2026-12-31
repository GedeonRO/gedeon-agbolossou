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
  importProjects,
  listProjects,
  moveProject,
  resetSection,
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
