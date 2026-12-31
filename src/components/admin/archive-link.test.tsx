import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ArchiveLink } from "./archive-link";

test("archiving asks twice, from a panel that is closed on arrival", () => {
  const html = renderToStaticMarkup(<ArchiveLink slug="cv-acme" archive={async () => {}} />);

  expect(html).not.toContain("<details");
  const opener = html.match(/<button[^>]*aria-expanded="[^"]*"[^>]*>/)?.[0] ?? "";
  expect(opener).toContain('aria-expanded="false"');
  expect(opener).toContain('type="button"');
  const panel = opener.match(/aria-controls="([^"]+)"/)?.[1] ?? "missing";
  const form = html.match(/<form[^>]*>/)?.[0] ?? "";
  expect(form).toContain(`id="${panel}"`);
  expect(form).toContain('hidden=""');
  expect(html).toMatch(/<input[^>]*type="hidden"[^>]*name="slug"[^>]*value="cv-acme"/);
  expect(html).toContain("Confirmer l&#x27;archivage");
});
