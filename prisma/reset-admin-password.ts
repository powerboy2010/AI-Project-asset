// กู้บัญชี Admin เมื่อจำรหัสผ่านไม่ได้: ตั้งรหัสเป็นค่า SEED_ADMIN_PASSWORD ในไฟล์ env โดยไม่ลบข้อมูลอื่น
//   npm run admin:reset-password            (asset_dev, อ่าน .env)
//   npm run admin:reset-password:staging    (asset_staging, อ่าน .env.staging)
// และยังทำให้: ปลดการหน่วง login, ยกเลิก Block, ออกจากระบบทุกอุปกรณ์, บันทึก audit log
// ถ้ายังไม่มี admin username นี้ (เช่นถูกลบ) จะสร้างให้ใหม่
import { prisma } from "../src/lib/db";
import { writeAudit } from "../src/lib/audit";
import { hashPassword } from "../src/lib/auth/password";
import { seedAdminFromEnv } from "./seed-data";

const LOCAL_DBS = ["asset_dev", "asset_test", "asset_staging"];

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? "postgresql://invalid");
  const db = url.pathname.slice(1);
  if (!LOCAL_DBS.includes(db) || !["localhost", "127.0.0.1", "::1"].includes(url.hostname)) {
    throw new Error(`Refusing to run on "${db}" at "${url.hostname}" (local databases only).`);
  }

  const admin = seedAdminFromEnv();
  if (!admin)
    throw new Error("Set SEED_ADMIN_USERNAME and SEED_ADMIN_PASSWORD in the env file first.");
  const username = admin.username.trim().toLowerCase();
  const passwordHash = await hashPassword(admin.password);

  await prisma.$transaction(async (tx) => {
    const existing = await tx.user.findFirst({ where: { username, deletedAt: null } });
    const user = existing
      ? await tx.user.update({
          where: { id: existing.id },
          data: { passwordHash, role: "ADMIN", status: "ACTIVE", mustChangePassword: false },
        })
      : await tx.user.create({
          data: { username, fullName: admin.fullName, role: "ADMIN", passwordHash },
        });

    await tx.loginThrottle.deleteMany({ where: { username } });
    await tx.session.deleteMany({ where: { userId: user.id } });
    await writeAudit(tx, {
      action: existing ? "PASSWORD_RESET" : "CREATE",
      entity: "User",
      entityId: user.id,
      after: { username, role: "ADMIN", status: "ACTIVE", source: "reset-admin-password script" },
    });
  });

  console.log(
    `Admin "${username}" on ${db}: password set from the env file (SEED_ADMIN_PASSWORD).`,
  );
  console.log("Login throttle cleared, account active, all old sessions signed out.");
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
