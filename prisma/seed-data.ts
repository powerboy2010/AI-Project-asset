// ข้อมูลตั้งต้นที่ทุกฐานข้อมูลต้องมี (รวมถึง server จริง) รันซ้ำได้โดยไม่สร้างข้อมูลซ้ำ
import type { PrismaClient } from "../src/generated/prisma/client";
import { MIN_PASSWORD_LENGTH } from "../src/lib/auth/config";
import { hashPassword } from "../src/lib/auth/password";

export const DEFAULT_STATUSES = [
  { systemMeaning: "IN_USE", name: "In use", sortOrder: 1 },
  { systemMeaning: "SPARE", name: "Spare", sortOrder: 2 },
  { systemMeaning: "BROKEN", name: "Broken", sortOrder: 3 },
  { systemMeaning: "REJECT", name: "Reject", sortOrder: 4 },
] as const;

export const DEFAULT_ASSET_TYPES = [
  "Computer PC",
  "Notebook",
  "Tablet",
  "Monitor",
  "Printer",
  "Scanner",
  "Projector",
  "Network Device",
  "UPS",
  "Mobile Phone",
] as const;

export type SeedAdmin = { username: string; password: string; fullName: string };

export type SeedResult = { adminCreated: boolean };

export async function seedBase(prisma: PrismaClient, admin?: SeedAdmin): Promise<SeedResult> {
  for (const s of DEFAULT_STATUSES) {
    // update: {} — Admin may have renamed the status; never overwrite their name.
    await prisma.assetStatus.upsert({
      where: { systemMeaning: s.systemMeaning },
      update: {},
      create: s,
    });
  }

  for (const [i, name] of DEFAULT_ASSET_TYPES.entries()) {
    await prisma.assetType.upsert({
      where: { name },
      update: {},
      create: { name, sortOrder: i + 1 },
    });
  }

  let adminCreated = false;
  if (admin) {
    const username = admin.username.trim().toLowerCase();
    const existing = await prisma.user.findFirst({ where: { username, deletedAt: null } });
    // Never reset an existing admin's password from the seed.
    if (!existing) {
      const user = await prisma.user.create({
        data: {
          username,
          fullName: admin.fullName,
          role: "ADMIN",
          authSource: "LOCAL",
          passwordHash: await hashPassword(admin.password),
        },
      });
      await prisma.auditLog.create({
        data: {
          action: "CREATE",
          entity: "User",
          entityId: user.id,
          after: { username, fullName: user.fullName, role: user.role, source: "seed" },
        },
      });
      adminCreated = true;
    }
  }

  return { adminCreated };
}

/** Read the first admin from env. Returns undefined (and the seed skips it) when not configured. */
export function seedAdminFromEnv(env: Record<string, string | undefined> = process.env) {
  const username = env.SEED_ADMIN_USERNAME?.trim();
  const password = env.SEED_ADMIN_PASSWORD;
  if (!username || !password || password === "CHANGE_ME") return undefined;
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`SEED_ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  return {
    username,
    password,
    fullName: env.SEED_ADMIN_FULLNAME?.trim() || "System Administrator",
  };
}
