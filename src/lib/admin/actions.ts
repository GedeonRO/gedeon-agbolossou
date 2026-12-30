"use server";

import "server-only";
import { refresh } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { readIp } from "@/lib/tracking/request";
import { adminEnv, requireAdmin } from "./auth";
import { adminHref } from "./config";
import { archiveLink, createLink } from "./links";
import { attemptLogin, type LoginResult } from "./login";
import { SESSION_COOKIE, SESSION_MAX_AGE_S } from "./session";

export type FormState = { error: string } | null;

const LOGIN_ERRORS = {
  invalid: "Mot de passe incorrect.",
  blocked: "Trop d'essais. Réessaie dans 15 minutes.",
  unconfigured: "Admin non configuré.",
} as const;

export async function login(_previous: FormState, formData: FormData): Promise<FormState> {
  const password = formData.get("password");

  let result: LoginResult;
  try {
    result = await attemptLogin(getDb(), {
      password: typeof password === "string" ? password : "",
      ip: readIp(await headers()),
      now: new Date(),
      env: adminEnv(),
    });
  } catch (error) {
    console.error("login", error);
    return { error: "Base de données injoignable. Réessaie dans un instant." };
  }
  if (!result.ok) return { error: LOGIN_ERRORS[result.reason] };

  (await cookies()).set(SESSION_COOKIE, result.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
  redirect(adminHref());
}

export async function logout(): Promise<void> {
  await requireAdmin();
  (await cookies()).delete(SESSION_COOKIE);
  redirect(adminHref("/connexion"));
}

const LINK_ERRORS = {
  label: "Donne un libellé (80 caractères au plus).",
  slug: "Code : minuscules, chiffres et tirets, 40 caractères au plus.",
  taken: "Ce code existe déjà.",
} as const;

const DB_UNCONFIGURED = "Base de données non configurée.";
const DB_UNREACHABLE = "Base de données injoignable. Réessaie dans un instant.";

const field = (formData: FormData, name: string) => {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
};

// `created` tells the form it can empty itself; an error leaves what was typed.
export type LinkFormState = { error: string } | { created: string } | null;

export async function createLinkAction(_previous: LinkFormState, formData: FormData): Promise<LinkFormState> {
  await requireAdmin();
  const db = getDb();
  if (!db) return { error: DB_UNCONFIGURED };

  const slug = field(formData, "slug");
  try {
    const result = await createLink(db, { label: field(formData, "label"), slug });
    if (!result.ok) return { error: LINK_ERRORS[result.error] };
  } catch (error) {
    console.error("createLink", error);
    return { error: DB_UNREACHABLE };
  }
  refresh();
  return { created: slug };
}

export async function archiveLinkAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const db = getDb();
  try {
    if (db) await archiveLink(db, field(formData, "slug"));
  } catch (error) {
    // The refreshed page says what happened: the link is still listed, or the database notice shows.
    console.error("archiveLink", error);
  }
  refresh();
}
