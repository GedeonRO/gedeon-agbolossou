// Folder of the admin under src/app. The proxy answers requests for it with a
// 404: the admin can only be reached through the secret path below.
export const ADMIN_SEGMENT = "backoffice";

const VALID_PATH = /^[a-z0-9-]{6,64}$/;

// The secret first path segment that leads to the admin. It comes from the
// ADMIN_PATH environment variable so it never appears in this public repository.
// Read on every call: the proxy and the tests both rely on the current value.
export function adminPath(): string | null {
  const value = process.env.ADMIN_PATH;
  return value && VALID_PATH.test(value) && value !== ADMIN_SEGMENT ? value : null;
}

// Address of an admin page as the browser sees it. Every link and redirect in
// the admin goes through this, never through ADMIN_SEGMENT.
export function adminHref(sub = ""): string {
  const path = adminPath();
  if (!path) throw new Error("ADMIN_PATH is not configured");
  return `/${path}${sub}`;
}
