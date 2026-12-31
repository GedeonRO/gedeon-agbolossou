import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createSessionToken, SESSION_COOKIE, sessionKey } from "@/lib/admin/session";

// Next's request and the file store are replaced by the smallest stand-ins;
// the real session check and the real rules run.
type TokenRules = (pathname: string, clientPayload: string | null, multipart: boolean) => Promise<unknown>;
const world = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  calls: [] as { body: unknown; onBeforeGenerateToken: TokenRules }[],
  fail: false,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (world.cookies.has(name) ? { name, value: world.cookies.get(name)! } : undefined),
  }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@vercel/blob/client", () => ({
  handleUpload: async (options: { body: unknown; onBeforeGenerateToken: TokenRules }) => {
    world.calls.push(options);
    if (world.fail) throw new Error("store says no, with details that stay on the server");
    return { type: "blob.generate-client-token", clientToken: "client-token-for-the-test" };
  },
}));

const env = { APP_SECRET: "test-secret-0123456789abcdef0123456789abcdef", ADMIN_PASSWORD: "correct horse" };
const signIn = () => world.cookies.set(SESSION_COOKIE, createSessionToken(sessionKey(env)!, new Date()));
const ask = async (body: unknown = { type: "blob.generate-client-token", payload: {} }) => {
  const { POST } = await import("./route");
  return POST(new Request("https://gedeon.example/porte-test-123/medias/envoi", { method: "POST", body: JSON.stringify(body) }));
};

beforeEach(() => {
  world.cookies.clear();
  world.calls.length = 0;
  world.fail = false;
  vi.stubEnv("ADMIN_PATH", "porte-test-123");
  vi.stubEnv("APP_SECRET", env.APP_SECRET);
  vi.stubEnv("ADMIN_PASSWORD", env.ADMIN_PASSWORD);
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token-not-a-real-one");
});
afterEach(() => vi.unstubAllEnvs());

test("without a session the route answers like a missing page and asks the store nothing", async () => {
  const response = await ask();
  expect(response.status).toBe(404);
  expect(await response.text()).toBe("");
  expect(world.calls).toEqual([]);
});

test("without the store's key the route says sending is off", async () => {
  signIn();
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  const response = await ask();
  expect(response.status).toBe(503);
  expect(world.calls).toEqual([]);
});

test("the admin gets a permission limited to the kind of file it asked for", async () => {
  signIn();
  const response = await ask();

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ type: "blob.generate-client-token", clientToken: "client-token-for-the-test" });
  const { onBeforeGenerateToken } = world.calls[0];
  expect(await onBeforeGenerateToken("projects/images/a.png", "image", false)).toEqual({
    allowedContentTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
    maximumSizeInBytes: 8 * 1024 * 1024,
    addRandomSuffix: true,
  });
  await expect(onBeforeGenerateToken("projects/images/a.png", "exe", false)).rejects.toThrow();
  await expect(onBeforeGenerateToken("ailleurs/a.png", "image", false)).rejects.toThrow();
});

test("a refusal or a failure of the store is answered without details", async () => {
  signIn();
  world.fail = true;
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const response = await ask();
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: "Envoi refusé." });
  log.mockRestore();
});

test("a body that is not JSON is refused", async () => {
  signIn();
  const { POST } = await import("./route");
  const response = await POST(new Request("https://gedeon.example/x", { method: "POST", body: "not json" }));
  expect(response.status).toBe(400);
  expect(world.calls).toEqual([]);
});
