import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { LinkForm } from "./link-form";
import { LoginForm } from "./login-form";
import { NewProjectForm } from "./new-project-form";

vi.mock("@/lib/admin/actions", () => ({ login: async () => null, createLinkAction: async () => null }));

const forms = {
  login: () => renderToStaticMarkup(<LoginForm />),
  link: () => renderToStaticMarkup(<LinkForm siteUrl="https://gedeon.example" />),
  project: () => renderToStaticMarkup(<NewProjectForm siteUrl="https://gedeon.example" create={async () => ({ ok: true })} />),
};

test("a form says what is wrong in its own words, never in the browser's bubble", () => {
  for (const [name, render] of Object.entries(forms)) {
    const html = render();
    // HTML attribute names ignore case; React writes this one as noValidate.
    expect(html, name).toMatch(/<form[^>]*novalidate=""/i);
    expect(html, name).not.toMatch(/<input[^>]* required=""/);
    // What has to be filled in is still announced.
    expect(html, name).toContain('aria-required="true"');
  }
});
