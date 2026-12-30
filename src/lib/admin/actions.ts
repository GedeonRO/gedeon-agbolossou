"use server";

import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { readIp } from "@/lib/tracking/request";
import { adminEnv } from "./auth";
import { adminHref } from "./config";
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
  (await cookies()).delete(SESSION_COOKIE);
  redirect(adminHref("/connexion"));
}
