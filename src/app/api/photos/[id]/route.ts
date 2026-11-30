import { getSession } from "@/lib/auth/current-user";
import { readAssetPhoto } from "@/lib/assets/photos";

/** Serve an asset photo to signed-in users only. ?size=thumb for the 400px version. */
export async function GET(request: Request, ctx: RouteContext<"/api/photos/[id]">) {
  if (!(await getSession())) return new Response("Unauthorized", { status: 401 });

  const id = Number((await ctx.params).id);
  if (!Number.isSafeInteger(id) || id <= 0) return new Response("Not found", { status: 404 });

  const size = new URL(request.url).searchParams.get("size") === "thumb" ? "thumb" : "full";
  const bytes = await readAssetPhoto(id, size);
  if (!bytes) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/webp",
      // File names are random UUIDs and never change: let the browser keep them, privately.
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
