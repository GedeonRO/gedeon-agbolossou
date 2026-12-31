import { upload } from "@vercel/blob/client";
import { uploadPath, type UploadKind } from "@/lib/admin/uploads";

// What the browser learns from a chosen file before it leaves the computer.
export type FileFacts = { width: number; height: number; firstImage: Blob | null };

const MULTIPART_FROM = 8 * 1024 * 1024;
const PATIENCE = 10_000;

// Reads a chosen file: its size and, for a video, its first image as a JPEG.
// Null when the browser cannot read it.
export function readChosenFile(file: File, kind: UploadKind): Promise<FileFacts | null> {
  return new Promise((resolve) => {
    const address = URL.createObjectURL(file);
    let settled = false;
    const done = (facts: FileFacts | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      URL.revokeObjectURL(address);
      resolve(facts);
    };

    if (kind === "image") {
      const image = new Image();
      image.onload = () => done({ width: image.naturalWidth, height: image.naturalHeight, firstImage: null });
      image.onerror = () => done(null);
      image.src = address;
    }

    const video = kind === "video" ? document.createElement("video") : null;
    // A video that never shows its first image still gives its size.
    const timer = setTimeout(
      () => done(video?.videoWidth ? { width: video.videoWidth, height: video.videoHeight, firstImage: null } : null),
      PATIENCE,
    );
    if (!video) return;

    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.onerror = () => done(null);
    // From here on the image at the start of the video can be drawn.
    video.onloadeddata = () => {
      const { videoWidth: width, videoHeight: height } = video;
      if (!width || !height) return done(null);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) return done({ width, height, firstImage: null });
      try {
        context.drawImage(video, 0, 0, width, height);
        canvas.toBlob((firstImage) => done({ width, height, firstImage }), "image/jpeg", 0.86);
      } catch {
        done({ width, height, firstImage: null });
      }
    };
    video.src = address;
  });
}

// Sends a file straight from the browser to the file store, with the
// permission the admin's route gives for this one file, and returns its
// address. `onProgress` receives a percentage.
export async function sendFile(
  file: File,
  kind: UploadKind,
  uploadUrl: string,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const stored = await upload(uploadPath(kind, file.name, file.type), file, {
    access: "public",
    handleUploadUrl: uploadUrl,
    clientPayload: kind,
    contentType: file.type,
    multipart: file.size > MULTIPART_FROM,
    onUploadProgress: onProgress ? ({ percentage }) => onProgress(Math.round(percentage)) : undefined,
  });
  return stored.url;
}

// The name of the image drawn from a video: "demo.mp4" -> "demo-attente.jpg".
export const waitingImageName = (videoName: string) => `${videoName.replace(/\.[^.]*$/, "")}-attente.jpg`;
