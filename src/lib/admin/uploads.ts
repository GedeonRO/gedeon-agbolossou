import { MEDIA_LIMITS } from "@/lib/content/project";

// The rules for sending a project's images and videos to the file store. The
// browser applies them before sending, and the server again when it gives the
// permission to send: the browser's word is never enough.

export type UploadKind = "image" | "video";

const MB = 1024 * 1024;
const NAME_LENGTH = 60;

const KINDS = {
  image: {
    folder: "projects/images",
    types: MEDIA_LIMITS.imageTypes,
    bytes: MEDIA_LIMITS.imageBytes,
    extensions: ["jpg", "jpeg", "png", "webp", "avif"],
    formats: "JPEG, PNG, WebP ou AVIF",
  },
  video: {
    folder: "projects/videos",
    types: MEDIA_LIMITS.videoTypes,
    bytes: MEDIA_LIMITS.videoBytes,
    extensions: ["mp4", "webm"],
    formats: "MP4 ou WebM",
  },
} as const;

const isKind = (value: unknown): value is UploadKind => value === "image" || value === "video";

// Sending needs the store's key, which Vercel sets when a Blob store is linked.
export function uploadsEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

const EXTENSION_OF: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

// Where a file goes in the store: "projects/<kind>s/<clean-name>.<extension>".
// A name without a usable extension takes the one of the file's format. The
// store adds a random suffix, so two files with one name do not collide.
export function uploadPath(kind: UploadKind, fileName: string, type?: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  const stem = (dot > 0 ? base.slice(0, dot) : base)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, NAME_LENGTH)
    .replace(/^-+|-+$/g, "");
  const written = dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
  const known = (KINDS[kind].extensions as readonly string[]).includes(written);
  const extension = known ? written : ((type && EXTENSION_OF[type]) ?? (/^[a-z0-9]{1,5}$/.test(written) ? written : ""));
  return `${KINDS[kind].folder}/${stem || "fichier"}${extension ? `.${extension}` : ""}`;
}

// What the permission to send one file allows, or null when the request is
// refused: an unknown kind, or a destination that uploadPath would not make.
export function uploadRules(
  clientPayload: string | null,
  pathname: string,
): { allowedContentTypes: string[]; maximumSizeInBytes: number; addRandomSuffix: true } | null {
  if (!isKind(clientPayload)) return null;
  const kind = KINDS[clientPayload];
  const [name, extension, ...rest] = pathname.startsWith(`${kind.folder}/`) ? pathname.slice(kind.folder.length + 1).split(".") : [];
  if (rest.length || !name || !extension) return null;
  if (!/^[a-z0-9-]+$/.test(name) || name.length > NAME_LENGTH) return null;
  if (!(kind.extensions as readonly string[]).includes(extension)) return null;
  return { allowedContentTypes: [...kind.types], maximumSizeInBytes: kind.bytes, addRandomSuffix: true };
}

// Why a chosen file cannot be sent, in the words shown after "Envoi impossible : ".
export function fileProblem(kind: UploadKind, file: { type: string; size: number }): string | null {
  const rules = KINDS[kind];
  if (!(rules.types as readonly string[]).includes(file.type)) return `format non accepté (${rules.formats})`;
  if (file.size === 0) return "fichier vide";
  if (file.size > rules.bytes) return `fichier trop lourd (${rules.bytes / MB} Mo au plus)`;
  return null;
}

// What the file picker offers.
export const acceptOf = (kind: UploadKind): string => KINDS[kind].types.join(",");
