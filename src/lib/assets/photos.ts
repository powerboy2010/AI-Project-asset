import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { storagePath, storageRoot } from "@/lib/storage";
import { assertAdmin, ServiceError, type Actor } from "@/lib/service-error";
import { th } from "@/messages/th";

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const FULL_SIZE = 1600;
const THUMB_SIZE = 400;

const p = th.assets.photos;

/** "photos/12/uuid.webp" -> "photos/12/uuid_thumb.webp" */
function thumbPathOf(storedPath: string): string {
  return storedPath.replace(/\.webp$/, "_thumb.webp");
}

/** Absolute path of a stored photo, refusing anything outside STORAGE_DIR. */
function absolute(relative: string): string {
  return storagePath(...relative.split("/"));
}

/**
 * Store a photo for an asset: decode with sharp (rejects non-images), fix the phone's EXIF
 * rotation, strip metadata (GPS etc.), and save a 1600px WebP plus a 400px thumbnail.
 */
export async function addAssetPhoto(
  actor: Actor,
  assetId: number,
  file: { bytes: Buffer; name: string },
) {
  assertAdmin(actor);
  const asset = await prisma.asset.findFirst({ where: { id: assetId, deletedAt: null } });
  if (!asset) throw new ServiceError("NOT_FOUND", th.assets.errors.notFound);
  if (file.bytes.length > MAX_PHOTO_BYTES) throw new ServiceError("INVALID", p.tooLarge);

  let full: Buffer;
  let thumb: Buffer;
  try {
    const image = sharp(file.bytes, { failOn: "error" }).rotate();
    full = await image
      .clone()
      .resize(FULL_SIZE, FULL_SIZE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    thumb = await image
      .clone()
      .resize(THUMB_SIZE, THUMB_SIZE, { fit: "cover" })
      .webp({ quality: 75 })
      .toBuffer();
  } catch {
    throw new ServiceError("INVALID", p.notImage);
  }

  const relative = `photos/${assetId}/${crypto.randomUUID()}.webp`;
  await fs.mkdir(path.dirname(absolute(relative)), { recursive: true });
  await fs.writeFile(absolute(relative), full);
  await fs.writeFile(absolute(thumbPathOf(relative)), thumb);

  try {
    return await prisma.$transaction(async (tx) => {
      const count = await tx.assetPhoto.count({ where: { assetId } });
      const photo = await tx.assetPhoto.create({
        data: {
          assetId,
          storagePath: relative,
          originalName: file.name.slice(0, 200),
          mimeType: "image/webp",
          sizeBytes: full.length,
          sortOrder: count,
          uploadedById: actor.id,
        },
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: "PHOTO_ADD",
        entity: "Asset",
        entityId: assetId,
        after: { photo: photo.originalName },
      });
      return photo;
    });
  } catch (err) {
    await removeFiles(relative);
    throw err;
  }
}

export async function deleteAssetPhoto(actor: Actor, photoId: number) {
  assertAdmin(actor);
  const photo = await prisma.assetPhoto.findUnique({ where: { id: photoId } });
  if (!photo) throw new ServiceError("NOT_FOUND", th.assets.errors.notFound);
  await prisma.$transaction(async (tx) => {
    await tx.assetPhoto.delete({ where: { id: photoId } });
    await writeAudit(tx, {
      actorId: actor.id,
      action: "PHOTO_DELETE",
      entity: "Asset",
      entityId: photo.assetId,
      before: { photo: photo.originalName },
    });
  });
  await removeFiles(photo.storagePath);
  return photo.assetId;
}

/** Read a photo's bytes for the protected image route. */
export async function readAssetPhoto(photoId: number, size: "full" | "thumb") {
  const photo = await prisma.assetPhoto.findUnique({
    where: { id: photoId },
    include: { asset: { select: { deletedAt: true } } },
  });
  if (!photo) return null;
  const rel = size === "thumb" ? thumbPathOf(photo.storagePath) : photo.storagePath;
  try {
    return await fs.readFile(absolute(rel));
  } catch {
    return null;
  }
}

async function removeFiles(relative: string) {
  await Promise.all(
    [relative, thumbPathOf(relative)].map((r) => fs.rm(absolute(r), { force: true })),
  );
}

/** For tests: where photos for an asset live. */
export function photoDir(assetId: number): string {
  return path.join(storageRoot(), "photos", String(assetId));
}
