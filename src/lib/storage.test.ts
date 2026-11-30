import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { storagePath, storageRoot } from "./storage";

describe("storage paths", () => {
  const original = process.env.STORAGE_DIR;
  beforeEach(() => {
    process.env.STORAGE_DIR = "./storage/unit";
  });
  afterEach(() => {
    process.env.STORAGE_DIR = original;
  });

  it("resolves STORAGE_DIR to an absolute path", () => {
    expect(path.isAbsolute(storageRoot())).toBe(true);
  });

  it("joins segments inside the root", () => {
    expect(storagePath("photos", "a.jpg")).toBe(path.join(storageRoot(), "photos", "a.jpg"));
  });

  it("rejects paths that escape the root", () => {
    expect(() => storagePath("..", "secret.txt")).toThrow();
    expect(() => storagePath("photos", "..", "..", "x")).toThrow();
  });

  it("throws when STORAGE_DIR is missing", () => {
    expect(() => storageRoot({})).toThrow("STORAGE_DIR");
  });
});
