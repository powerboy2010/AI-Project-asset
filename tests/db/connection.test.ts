import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";

describe("database connection", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("connects to the asset_test database", async () => {
    const rows = await prisma.$queryRaw<{ db: string }[]>`SELECT current_database() AS db`;
    expect(rows[0].db).toBe("asset_test");
  });
});
