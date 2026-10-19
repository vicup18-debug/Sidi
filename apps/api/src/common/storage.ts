import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { BadRequestException } from "@nestjs/common";

/**
 * Uploaded images (product photos, category images). Stored on the API's disk under
 * UPLOAD_DIR and served at /uploads. Before launch, swap this for the S3-compatible
 * bucket: only this file changes.
 */
export const UPLOAD_DIR = resolve(process.env.UPLOAD_DIR?.trim() || "uploads");
const MAX_BYTES = 5 * 1024 * 1024;

export interface UploadedImage {
  buffer: Buffer;
  size: number;
  mimetype: string;
  originalname: string;
}

/** Checks the file really is an image by its first bytes, not its name. */
function imageType(buffer: Buffer): "jpg" | "png" | "webp" | null {
  if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpg";
  if (buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "png";
  if (buffer.length > 12 && buffer.subarray(0, 4).toString() === "RIFF" && buffer.subarray(8, 12).toString() === "WEBP")
    return "webp";
  return null;
}

export function publicBase(): string {
  const port = process.env.PORT ?? "4000";
  return (process.env.API_PUBLIC_URL?.trim() || `http://localhost:${port}`).replace(/\/$/, "");
}

export async function saveImage(file: UploadedImage | undefined, folder: string): Promise<string> {
  if (!file?.buffer?.length) throw new BadRequestException("Choose a photo to upload.");
  if (file.size > MAX_BYTES) throw new BadRequestException("Photos can be up to 5MB.");
  const ext = imageType(file.buffer);
  if (!ext) throw new BadRequestException("Upload a JPG, PNG or WebP photo.");
  const name = `${randomBytes(12).toString("hex")}.${ext}`;
  await mkdir(join(UPLOAD_DIR, folder), { recursive: true });
  await writeFile(join(UPLOAD_DIR, folder, name), file.buffer);
  return `${publicBase()}/uploads/${folder}/${name}`;
}

export async function removeImage(url: string): Promise<void> {
  const prefix = `${publicBase()}/uploads/`;
  if (!url.startsWith(prefix)) return;
  const relative = url.slice(prefix.length);
  if (relative.includes("..")) return;
  await unlink(join(UPLOAD_DIR, relative)).catch(() => undefined);
}
