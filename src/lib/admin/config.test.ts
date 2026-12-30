import { afterEach, expect, test, vi } from "vitest";
import { adminHref, adminPath } from "./config";

afterEach(() => vi.unstubAllEnvs());

test("reads a valid path", () => {
  vi.stubEnv("ADMIN_PATH", "porte-test-123");
  expect(adminPath()).toBe("porte-test-123");
  expect(adminHref()).toBe("/porte-test-123");
  expect(adminHref("/visites")).toBe("/porte-test-123/visites");
});

test.each([undefined, "", "abc", "Porte-Test", "with/slash", "with.dot", "backoffice", "a".repeat(65)])(
  "%s is not a usable path",
  (value) => {
    vi.stubEnv("ADMIN_PATH", value);
    expect(adminPath()).toBeNull();
    expect(() => adminHref()).toThrow();
  },
);
