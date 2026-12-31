// The host of the owner's file store, where uploaded images and videos live:
// "<store id>.public.blob.vercel-storage.com". The site shows remote files
// from this host and from no other, so nobody can have it fetch and resize
// files of a store that is not the owner's.
//
// Vercel sets BLOB_STORE_ID and BLOB_READ_WRITE_TOKEN (which carries the same
// id) when a store is linked; BLOB_PUBLIC_HOST gives the host outright if the
// store's addresses ever look different. Null: no store, no remote file.

// The three settings read: BLOB_PUBLIC_HOST, BLOB_STORE_ID, BLOB_READ_WRITE_TOKEN.
type Env = Record<string, string | undefined>;

const SUFFIX = ".public.blob.vercel-storage.com";

export function blobHost(env: Env = process.env): string | null {
  const given = env.BLOB_PUBLIC_HOST?.trim().toLowerCase();
  if (given) return /^[a-z0-9-]+\.public\.blob\.vercel-storage\.com$/.test(given) ? given : null;

  const id = (env.BLOB_STORE_ID?.replace(/^store_/, "") || env.BLOB_READ_WRITE_TOKEN?.split("_")[3] || "").toLowerCase();
  return /^[a-z0-9]+$/.test(id) ? `${id}${SUFFIX}` : null;
}
