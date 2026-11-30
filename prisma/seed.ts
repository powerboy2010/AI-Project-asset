// npx prisma db seed (รันอัตโนมัติใน npm run db:reset)
// ข้อมูลตัวอย่างจำนวนมาก (ทรัพย์สิน ~200 ชิ้น, คำขอยืม, รอบตรวจนับ) จะเพิ่มทีละส่วนตามขั้น 3-7
import { prisma } from "../src/lib/db";
import { seedAdminFromEnv, seedBase } from "./seed-data";

async function main() {
  const [{ db }] = await prisma.$queryRaw<{ db: string }[]>`SELECT current_database() AS db`;
  const admin = seedAdminFromEnv();
  const { adminCreated } = await seedBase(prisma, admin);

  console.log(`Seeded ${db}: statuses + asset types.`);
  if (!admin) {
    console.log("No first admin: set SEED_ADMIN_USERNAME and SEED_ADMIN_PASSWORD in the env file.");
  } else {
    console.log(
      adminCreated
        ? `Created admin "${admin.username.toLowerCase()}".`
        : `Admin "${admin.username.toLowerCase()}" already exists (password unchanged).`,
    );
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
