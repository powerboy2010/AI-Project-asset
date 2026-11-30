// ข้อมูลตัวอย่างสมจริงสำหรับ asset_dev / asset_staging (เปิดด้วย SEED_DEMO_DATA="true")
// ห้ามเปิดบน server จริง: เป็นข้อมูลสมมติทั้งหมด
// สร้างเฉพาะเมื่อยังไม่มีทรัพย์สินเลย จึงรันซ้ำได้ไม่ซ้ำซ้อน
import type { PrismaClient } from "../src/generated/prisma/client";

const DEPARTMENTS = [
  "IT",
  "บัญชี",
  "การเงิน",
  "บุคคล",
  "จัดซื้อ",
  "ขาย",
  "การตลาด",
  "ผลิต",
  "คลังสินค้า",
  "ผู้บริหาร",
];
const LOCATIONS = [
  "อาคาร A ชั้น 1",
  "อาคาร A ชั้น 2",
  "อาคาร A ชั้น 3",
  "อาคาร B ชั้น 1",
  "อาคาร B ชั้น 2",
  "ห้องประชุมใหญ่",
  "ห้อง Server",
  "คลัง IT",
];
const BRANDS = [
  "Dell",
  "HP",
  "Lenovo",
  "Apple",
  "Samsung",
  "Acer",
  "Asus",
  "Epson",
  "Cisco",
  "APC",
];

/** Type name -> prefix, how many, which brands, and whether it has a MAC. */
const PLAN: { type: string; prefix: string; count: number; brands: string[]; mac: number }[] = [
  { type: "Computer PC", prefix: "PC", count: 55, brands: ["Dell", "HP", "Lenovo"], mac: 1 },
  {
    type: "Notebook",
    prefix: "NB",
    count: 45,
    brands: ["Dell", "HP", "Lenovo", "Apple", "Asus"],
    mac: 2,
  },
  { type: "Monitor", prefix: "MN", count: 50, brands: ["Dell", "Samsung", "HP", "Acer"], mac: 0 },
  { type: "Tablet", prefix: "TB", count: 12, brands: ["Apple", "Samsung"], mac: 1 },
  { type: "Printer", prefix: "PR", count: 12, brands: ["HP", "Epson"], mac: 1 },
  { type: "Projector", prefix: "PJ", count: 6, brands: ["Epson"], mac: 0 },
  { type: "Network Device", prefix: "NW", count: 10, brands: ["Cisco"], mac: 1 },
  { type: "UPS", prefix: "UP", count: 10, brands: ["APC"], mac: 0 },
];

/** Small deterministic PRNG so every reset produces the same data. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export async function seedDemo(prisma: PrismaClient, createdById: string) {
  if ((await prisma.asset.count()) > 0) return { created: 0 };

  const rand = rng(20261201);
  const pick = <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  const hex = () =>
    Math.floor(rand() * 256)
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();

  const upsertAll = async (
    names: string[],
    upsert: (name: string) => Promise<{ id: number; name: string }>,
  ) => new Map((await Promise.all(names.map(upsert))).map((r) => [r.name, r.id]));

  const depts = await upsertAll(DEPARTMENTS, (name) =>
    prisma.department.upsert({ where: { name }, update: {}, create: { name } }),
  );
  const locs = await upsertAll(LOCATIONS, (name) =>
    prisma.location.upsert({ where: { name }, update: {}, create: { name } }),
  );
  const brands = await upsertAll(BRANDS, (name) =>
    prisma.brand.upsert({ where: { name }, update: {}, create: { name } }),
  );
  const types = new Map((await prisma.assetType.findMany()).map((t) => [t.name, t.id]));
  const statuses = new Map(
    (await prisma.assetStatus.findMany()).map((s) => [s.systemMeaning, s.id]),
  );

  let created = 0;
  for (const p of PLAN) {
    const typeId = types.get(p.type);
    if (!typeId) continue;
    for (let i = 1; i <= p.count; i++) {
      const roll = rand();
      const meaning =
        roll < 0.78 ? "IN_USE" : roll < 0.9 ? "SPARE" : roll < 0.97 ? "BROKEN" : "REJECT";
      const year = 2021 + Math.floor(rand() * 6);
      const brand = pick(p.brands);
      const macs = Array.from({ length: p.mac }, () =>
        ["00", hex(), hex(), hex(), hex(), hex()].join(":"),
      );
      await prisma.asset.create({
        data: {
          itNo: `${p.prefix}-${year}-${String(i).padStart(3, "0")}`,
          accountNo: rand() < 0.8 ? `FA${year}${String(1000 + created).padStart(5, "0")}` : null,
          serialNo: `${brand.slice(0, 2).toUpperCase()}${Math.floor(rand() * 1e9)
            .toString(36)
            .toUpperCase()}${i}`,
          assetTypeId: typeId,
          brandId: brands.get(brand)!,
          departmentId: meaning === "SPARE" ? depts.get("IT")! : depts.get(pick(DEPARTMENTS))!,
          locationId:
            meaning === "SPARE" || meaning === "BROKEN"
              ? locs.get("คลัง IT")!
              : p.type === "Network Device"
                ? locs.get("ห้อง Server")!
                : locs.get(pick(LOCATIONS))!,
          statusId: statuses.get(meaning)!,
          loanable:
            (p.type === "Notebook" || p.type === "Tablet" || p.type === "Projector") &&
            meaning === "SPARE",
          remark: meaning === "BROKEN" ? "รอส่งซ่อม" : rand() < 0.1 ? "ตัวอย่างหมายเหตุ" : null,
          createdById,
          macs: { create: macs.map((mac) => ({ mac })) },
        },
      });
      created++;
    }
  }
  return { created };
}
