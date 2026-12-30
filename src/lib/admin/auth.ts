import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { adminHref } from "./config";
import { type AdminEnv, SESSION_COOKIE, sessionKey, verifySessionToken } from "./session";

export function adminEnv(): AdminEnv {
  const { APP_SECRET, ADMIN_PASSWORD } = process.env;
  return { APP_SECRET, ADMIN_PASSWORD };
}

export async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  // A session expires, so it is checked against the clock of a real request,
  // never while prerendering.
  await connection();
  return verifySessionToken(token, sessionKey(adminEnv()), new Date());
}

// Every admin page and action calls this itself before reading or writing
// anything: a layout does not protect the pages under it.
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect(adminHref("/connexion"));
}
