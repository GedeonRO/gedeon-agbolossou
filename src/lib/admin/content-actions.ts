"use server";

import "server-only";
import { refresh, updateTag } from "next/cache";
import { getDb } from "@/db/client";
import { CONTENT_TAG } from "@/lib/content/cached";
import { isSectionKey } from "@/lib/content/sections";
import type { FieldError } from "@/lib/content/shape";
import { resetSection, saveSection } from "@/lib/content/store";
import { requireAdmin } from "./auth";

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
