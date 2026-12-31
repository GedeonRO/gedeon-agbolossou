import { expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));

// A project published from the admin has no page prepared at build time.
// Left to its default, Next answers the first visit of such an address with a
// shell shared by all projects, prepared at build time: that visitor is told
// the project does not exist, and the page then kept the home page's title and
// canonical address. With this setting the first visit waits for the complete
// page. Checked against a running server, which a unit test cannot do: this
// only keeps the setting from being dropped.
test("the first visit of a project published after the build waits for its complete page", async () => {
  const page: Record<string, unknown> = await import("./page");
  expect(page.ensureStatic).toBe("navigation");
});
