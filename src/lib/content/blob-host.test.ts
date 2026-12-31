import { afterEach, expect, test, vi } from "vitest";
import { blobHost } from "./blob-host";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

test("the store's host comes from what Vercel sets when a store is linked", () => {
  expect(blobHost({})).toBeNull();
  expect(blobHost({ BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_AbC123_not-a-real-key" })).toBe("abc123.public.blob.vercel-storage.com");
  expect(blobHost({ BLOB_STORE_ID: "store_XyZ9", BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_AbC123_x" })).toBe("xyz9.public.blob.vercel-storage.com");
  expect(blobHost({ BLOB_STORE_ID: "XyZ9" })).toBe("xyz9.public.blob.vercel-storage.com");
  // A key that does not look like one gives no host rather than a wrong one.
  expect(blobHost({ BLOB_READ_WRITE_TOKEN: "something-else" })).toBeNull();
  expect(blobHost({ BLOB_STORE_ID: "a/b.evil.example" })).toBeNull();
});

test("the host can be given outright, and only a store's host is taken", () => {
  expect(blobHost({ BLOB_PUBLIC_HOST: " Mine.public.blob.vercel-storage.com ", BLOB_STORE_ID: "other" })).toBe("mine.public.blob.vercel-storage.com");
  expect(blobHost({ BLOB_PUBLIC_HOST: "evil.example" })).toBeNull();
  expect(blobHost({ BLOB_PUBLIC_HOST: "a.public.blob.vercel-storage.com.evil.example" })).toBeNull();
});

test("the site's images accept the owner's store and no other remote host", async () => {
  vi.stubEnv("BLOB_PUBLIC_HOST", "");
  vi.stubEnv("BLOB_STORE_ID", "");
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_AbC123_not-a-real-key");
  const linked = (await import("../../../next.config")).default;
  expect(linked.images?.remotePatterns).toEqual([{ protocol: "https", hostname: "abc123.public.blob.vercel-storage.com" }]);

  vi.resetModules();
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  const bare = (await import("../../../next.config")).default;
  expect(bare.images?.remotePatterns).toEqual([]);
});
