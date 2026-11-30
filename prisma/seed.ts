// ข้อมูลตัวอย่างสำหรับ asset_dev / asset_staging
// ขั้น 0.5 วางโครงไว้ก่อน ข้อมูลจริงจะเพิ่มทีละส่วนตามขั้น 1-7 (ผู้ใช้, ทรัพย์สิน, คำขอยืม, รอบตรวจนับ)
import { prisma } from "../src/lib/db";

async function main() {
  const [{ db }] = await prisma.$queryRaw<{ db: string }[]>`SELECT current_database() AS db`;
  console.log(`Seeding ${db}: nothing to seed yet (models arrive in step 1).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
