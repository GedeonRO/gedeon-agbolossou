import { afterEach, expect, test, vi } from "vitest";
import { fileProblem, uploadPath, uploadRules, uploadsEnabled } from "./uploads";

afterEach(() => vi.unstubAllEnvs());

const MB = 1024 * 1024;

test("an image may be JPEG, PNG, WebP or AVIF up to 8 MB", () => {
  expect(uploadRules("image", "projects/images/ecran-1.png")).toEqual({
    allowedContentTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
    maximumSizeInBytes: 8 * MB,
    addRandomSuffix: true,
  });
});

test("a video may be MP4 or WebM up to 50 MB", () => {
  expect(uploadRules("video", "projects/videos/demo.mp4")).toEqual({
    allowedContentTypes: ["video/mp4", "video/webm"],
    maximumSizeInBytes: 50 * MB,
    addRandomSuffix: true,
  });
});

test("any other payload is refused", () => {
  expect(uploadRules(null, "projects/images/a.png")).toBeNull();
  expect(uploadRules("exe", "projects/images/a.png")).toBeNull();
  expect(uploadRules("constructor", "projects/images/a.png")).toBeNull();
});

test("a file is only accepted in the folder of its kind, under a safe name", () => {
  for (const pathname of [
    "projects/videos/a.mp4",
    "a.png",
    "projects/images/../../secret.png",
    "projects/images/sub/a.png",
    "projects/images/A B.png",
    "/projects/images/a.png",
    "projects/images/a.svg",
    "projects/images/a",
  ]) {
    expect(uploadRules("image", pathname), pathname).toBeNull();
  }
  expect(uploadRules("video", "projects/videos/a.png")).toBeNull();
  expect(uploadRules("image", "projects/images/a.jpeg")).not.toBeNull();
  expect(uploadRules("video", "projects/videos/a.webm")).not.toBeNull();
});

test("file names are reduced to safe characters", () => {
  expect(uploadPath("image", "../Écran 1 (final).PNG")).toBe("projects/images/ecran-1-final.png");
  expect(uploadPath("video", "C:\\Vidéos\\Démo produit.MP4")).toBe("projects/videos/demo-produit.mp4");
  expect(uploadPath("image", "....jpg")).toBe("projects/images/fichier.jpg");
  expect(uploadPath("image", `${"a".repeat(200)}.webp`)).toBe(`projects/images/${"a".repeat(60)}.webp`);
  // A name without a usable extension takes the one of its format.
  expect(uploadPath("image", "capture", "image/png")).toBe("projects/images/capture.png");
  expect(uploadPath("video", "clip.mov", "video/mp4")).toBe("projects/videos/clip.mp4");
  expect(uploadPath("image", "photo.JPEG", "image/jpeg")).toBe("projects/images/photo.jpeg");
  // What it makes is what the server accepts.
  expect(uploadRules("image", uploadPath("image", "../Écran 1 (final).PNG"))).not.toBeNull();
});

test("a file is checked before it is sent", () => {
  expect(fileProblem("image", { type: "image/webp", size: 8 * MB })).toBeNull();
  expect(fileProblem("image", { type: "image/gif", size: 10 })).toBe("format non accepté (JPEG, PNG, WebP ou AVIF)");
  expect(fileProblem("image", { type: "image/png", size: 8 * MB + 1 })).toBe("fichier trop lourd (8 Mo au plus)");
  expect(fileProblem("video", { type: "video/webm", size: 50 * MB })).toBeNull();
  expect(fileProblem("video", { type: "video/quicktime", size: 10 })).toBe("format non accepté (MP4 ou WebM)");
  expect(fileProblem("video", { type: "video/mp4", size: 50 * MB + 1 })).toBe("fichier trop lourd (50 Mo au plus)");
  expect(fileProblem("image", { type: "image/png", size: 0 })).toBe("fichier vide");
});

test("sending is on only when the store's key is there", () => {
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  expect(uploadsEnabled()).toBe(false);
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token-not-a-real-one");
  expect(uploadsEnabled()).toBe(true);
});
