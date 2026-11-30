// npx prisma db seed (รันอัตโนมัติใน npm run db:reset)
// - ข้อมูลตั้งต้น (สถานะ, ประเภท, Admin คนแรก): ทุกฐานข้อมูล
// - ข้อมูลตัวอย่าง (~200 ทรัพย์สิน ฯลฯ): เฉพาะเมื่อ SEED_DEMO_DATA="true" (เครื่องพัฒนา / staging)
//   คำขอยืมและรอบตรวจนับตัวอย่างจะเพิ่มในขั้น 5 และ 7
import { prisma } from "../src/lib/db";
import { seedAdminFromEnv, seedBase } from "./seed-data";
import { seedDemo } from "./seed-demo";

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

  if (process.env.SEED_DEMO_DATA === "true") {
    const owner = await prisma.user.findFirst({
      where: { role: "ADMIN", deletedAt: null },
      orderBy: { createdAt: "asc" },
    });
    if (!owner) {
      console.log("Demo data skipped: needs an admin user first.");
    } else {
      const { created } = await seedDemo(prisma, owner.id);
      console.log(
        created
          ? `Demo data: ${created} assets with departments, locations and brands.`
          : "Demo data skipped: assets already exist.",
      );
    }
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
