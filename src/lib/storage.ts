import path from "node:path";

/**
 * Root folder for uploaded photos and generated files.
 * Always read from STORAGE_DIR so the same code runs on macOS, Windows and the server.
 */
export function storageRoot(env: Record<string, string | undefined> = process.env): string {
  const dir = env.STORAGE_DIR;
  if (!dir) throw new Error("STORAGE_DIR is not set");
  return path.resolve(dir);
}

/** Build a path inside STORAGE_DIR, refusing anything that escapes it (e.g. "../"). */
export function storagePath(...segments: string[]): string {
  const root = storageRoot();
  const full = path.resolve(root, ...segments);
  const rel = path.relative(root, full);
  if (rel === "" || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error("Path escapes STORAGE_DIR");
  }
  return full;
}
