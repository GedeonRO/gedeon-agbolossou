// The text side of personalized links. No database here: the link form runs
// this in the browser.

const MAX_SLUG_LENGTH = 40;

// "Société Générale — Été 2027" -> "societe-generale-ete-2027"
export function slugify(label: string): string {
  return label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/^-+|-+$/g, "");
}

export function linkUrl(siteUrl: string, slug: string): string {
  return `${siteUrl}/?ref=${slug}`;
}
