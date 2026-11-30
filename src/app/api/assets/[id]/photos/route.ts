import { getSession, isAdmin } from "@/lib/auth/current-user";
import { addAssetPhoto, MAX_PHOTO_BYTES } from "@/lib/assets/photos";
import { ServiceError } from "@/lib/service-error";
import { th } from "@/messages/th";

/**
 * Upload one photo (multipart field "file"). The page sends files one per request so each stays
 * well under the request size limits, and shows progress.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/assets/[id]/photos">) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(session.user)) {
    return Response.json({ error: th.common.forbiddenAction }, { status: 403 });
  }

  const assetId = Number((await ctx.params).id);
  if (!Number.isSafeInteger(assetId) || assetId <= 0) {
    return Response.json({ error: th.assets.errors.notFound }, { status: 404 });
  }

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_PHOTO_BYTES + 64 * 1024) {
    return Response.json({ error: th.assets.photos.tooLarge }, { status: 413 });
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: th.assets.photos.notImage }, { status: 400 });
  }

  try {
    const photo = await addAssetPhoto(session.user, assetId, {
      bytes: Buffer.from(await file.arrayBuffer()),
      name: file.name,
    });
    return Response.json({ id: photo.id }, { status: 201 });
  } catch (err) {
    if (err instanceof ServiceError) {
      const status = err.code === "NOT_FOUND" ? 404 : err.code === "FORBIDDEN" ? 403 : 400;
      return Response.json({ error: err.message }, { status });
    }
    console.error(err);
    return Response.json({ error: th.assets.photos.failed }, { status: 500 });
  }
}
