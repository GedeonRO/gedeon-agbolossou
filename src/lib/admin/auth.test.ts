import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createSessionToken, SESSION_COOKIE, sessionKey } from "./session";

// The request and the navigation are Next's: they are replaced here by the
// smallest stand-ins, so the real session check and the real actions run.
const request = vi.hoisted(() => ({ cookies: new Map<string, string>() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: () => {} }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (name: string) => (request.cookies.has(name) ? { name, value: request.cookies.get(name)! } : undefined),
    delete: (name: string) => void request.cookies.delete(name),
  }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));

const env = { APP_SECRET: "test-secret-0123456789abcdef0123456789abcdef", ADMIN_PASSWORD: "correct horse" };
const signIn = () => request.cookies.set(SESSION_COOKIE, createSessionToken(sessionKey(env)!, new Date()));

beforeEach(() => {
  request.cookies.clear();
  vi.stubEnv("ADMIN_PATH", "porte-test-123");
  vi.stubEnv("APP_SECRET", env.APP_SECRET);
  vi.stubEnv("ADMIN_PASSWORD", env.ADMIN_PASSWORD);
  vi.stubEnv("DATABASE_URL", "");
});
afterEach(() => vi.unstubAllEnvs());

// The admin's address is a secret. A request without a session must never be
// told where the sign-in page is: it gets a missing page.
test("without a session, a page answers as missing and reveals no address", async () => {
  const { requireAdmin } = await import("./auth");
  await expect(requireAdmin()).rejects.toThrow("NOT_FOUND");

  request.cookies.set(SESSION_COOKIE, "9999999999.forged");
  await expect(requireAdmin()).rejects.toThrow("NOT_FOUND");
});

test("with a session, a page is served", async () => {
  const { requireAdmin } = await import("./auth");
  signIn();
  await expect(requireAdmin()).resolves.toBeUndefined();
});

test("every action that acts on the admin refuses a request without a session", async () => {
  const { archiveLinkAction, createLinkAction, logout } = await import("./actions");
  const form = new FormData();
  form.set("label", "Acme");
  form.set("slug", "acme");

  await expect(logout()).rejects.toThrow("NOT_FOUND");
  await expect(createLinkAction(null, form)).rejects.toThrow("NOT_FOUND");
  await expect(archiveLinkAction(form)).rejects.toThrow("NOT_FOUND");
});

test("signing out ends the session and returns to the sign-in page", async () => {
  const { logout } = await import("./actions");
  signIn();
  await expect(logout()).rejects.toThrow("REDIRECT /porte-test-123/connexion");
  expect(request.cookies.has(SESSION_COOKIE)).toBe(false);
});
