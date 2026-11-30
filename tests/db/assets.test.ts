import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  createAsset,
  deleteAsset,
  getAsset,
  listAssets,
  updateAsset,
  type AssetInput,
} from "@/lib/assets/service";
import { addAssetPhoto, deleteAssetPhoto, photoDir, readAssetPhoto } from "@/lib/assets/photos";
import { DEFAULT_PARAMS, type AssetListParams } from "@/lib/assets/list-params";
import { ServiceError, type Actor } from "@/lib/service-error";
import { seedBase } from "../../prisma/seed-data";
import { errorOf, resetDatabase } from "./helpers";

let admin: Actor;
let normal: Actor;
let ref: {
  notebook: number;
  monitor: number;
  inUse: number;
  spare: number;
  dell: number;
  it: number;
  hr: number;
};

async function expectServiceError(
  promise: Promise<unknown>,
  code: ServiceError["code"],
  field?: string,
) {
  const err = await errorOf(promise);
  expect(err).toBeInstanceOf(ServiceError);
  expect((err as ServiceError).code).toBe(code);
  if (field) expect((err as ServiceError).field).toBe(field);
}

const base = (over: Partial<AssetInput> = {}): AssetInput => ({
  itNo: "IT-0001",
  assetTypeId: ref.notebook,
  statusId: ref.inUse,
  ...over,
});

const list = (over: Partial<AssetListParams> = {}) =>
  listAssets(admin, { ...DEFAULT_PARAMS, ...over });

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await resetDatabase();
  await seedBase(prisma);
  admin = await prisma.user.create({
    data: { username: "admin", fullName: "Admin", role: "ADMIN" },
  });
  normal = await prisma.user.create({ data: { username: "u", fullName: "U", role: "USER" } });
  const type = (name: string) => prisma.assetType.findUniqueOrThrow({ where: { name } });
  const status = (m: "IN_USE" | "SPARE") =>
    prisma.assetStatus.findUniqueOrThrow({ where: { systemMeaning: m } });
  ref = {
    notebook: (await type("Notebook")).id,
    monitor: (await type("Monitor")).id,
    inUse: (await status("IN_USE")).id,
    spare: (await status("SPARE")).id,
    dell: (await prisma.brand.create({ data: { name: "Dell" } })).id,
    it: (await prisma.department.create({ data: { name: "IT" } })).id,
    hr: (await prisma.department.create({ data: { name: "HR" } })).id,
  };
});

describe("createAsset", () => {
  it("saves the asset with the recorder, normalized MACs and a CREATE audit entry", async () => {
    const asset = await createAsset(
      admin,
      base({ macs: "aa-bb-cc-dd-ee-ff\n112233445566", serialNo: "  SN1 ", remark: " note " }),
    );
    expect(asset.createdById).toBe(admin.id);
    expect(asset.serialNo).toBe("SN1");
    expect(asset.remark).toBe("note");
    expect(asset.macs.map((m) => m.mac)).toEqual(["11:22:33:44:55:66", "AA:BB:CC:DD:EE:FF"]);

    const log = await prisma.auditLog.findFirstOrThrow({
      where: { entity: "Asset", action: "CREATE" },
    });
    expect(log.actorId).toBe(admin.id);
    expect(log.after).toMatchObject({ itNo: "IT-0001", assetType: "Notebook", status: "In use" });
  });

  it.each([
    ["itNo", { itNo: "IT-0001" }, { itNo: "IT-0001" }],
    ["serialNo", { serialNo: "SN-1" }, { itNo: "IT-0002", serialNo: "SN-1" }],
    ["accountNo", { accountNo: "AC-1" }, { itNo: "IT-0002", accountNo: "AC-1" }],
  ] as const)("rejects a duplicate %s and names the field", async (field, first, second) => {
    await createAsset(admin, base(first));
    await expectServiceError(createAsset(admin, base(second)), "CONFLICT", field);
  });

  it("allows reusing the IT No. of a deleted asset", async () => {
    const old = await createAsset(admin, base());
    await deleteAsset(admin, old.id);
    const reused = await createAsset(admin, base());
    expect(reused.id).not.toBe(old.id);
  });

  it("rejects an invalid MAC and names it", async () => {
    const err = await errorOf(createAsset(admin, base({ macs: "AA:BB:CC:DD:EE:FF, nope" })));
    expect((err as ServiceError).field).toBe("macs");
    expect((err as ServiceError).message).toContain("nope");
  });

  it("requires an IT No., a type and a status that exist", async () => {
    await expectServiceError(createAsset(admin, base({ itNo: "  " })), "INVALID", "itNo");
    await expectServiceError(
      createAsset(admin, base({ assetTypeId: 9999 })),
      "INVALID",
      "assetTypeId",
    );
    await expectServiceError(createAsset(admin, base({ statusId: 9999 })), "INVALID", "statusId");
  });
});

describe("updateAsset", () => {
  it("logs only the changed fields with before and after values", async () => {
    const asset = await createAsset(admin, base({ departmentId: ref.it, macs: "AABBCCDDEEFF" }));
    await updateAsset(
      admin,
      asset.id,
      base({ departmentId: ref.hr, statusId: ref.spare, macs: "AABBCCDDEEFF" }),
    );

    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: "UPDATE" } });
    expect(log.before).toEqual({ department: "IT", status: "In use" });
    expect(log.after).toEqual({ department: "HR", status: "Spare" });

    const saved = await prisma.asset.findUniqueOrThrow({ where: { id: asset.id } });
    expect(saved.updatedById).toBe(admin.id);
  });

  it("writes no audit entry when nothing changed", async () => {
    const asset = await createAsset(admin, base());
    await updateAsset(admin, asset.id, base());
    expect(await prisma.auditLog.count({ where: { action: "UPDATE" } })).toBe(0);
  });

  it("lets an asset keep its own number but not take another's", async () => {
    const a = await createAsset(admin, base());
    await createAsset(admin, base({ itNo: "IT-0002" }));
    await updateAsset(admin, a.id, base({ remark: "same number is fine" }));
    await expectServiceError(
      updateAsset(admin, a.id, base({ itNo: "IT-0002" })),
      "CONFLICT",
      "itNo",
    );
  });

  it("replaces the MAC list", async () => {
    const a = await createAsset(admin, base({ macs: "AABBCCDDEEFF" }));
    const updated = await updateAsset(admin, a.id, base({ macs: "11:22:33:44:55:66" }));
    expect(updated!.macs.map((m) => m.mac)).toEqual(["11:22:33:44:55:66"]);
  });
});

describe("deleteAsset", () => {
  it("soft-deletes, hides it from the list and logs the old values", async () => {
    const a = await createAsset(admin, base());
    await deleteAsset(admin, a.id);

    expect(
      (await prisma.asset.findUniqueOrThrow({ where: { id: a.id } })).deletedAt,
    ).not.toBeNull();
    expect((await list()).total).toBe(0);
    await expectServiceError(getAsset(admin, a.id), "NOT_FOUND");
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: "DELETE" } });
    expect(log.before).toMatchObject({ itNo: "IT-0001" });
  });
});

describe("listAssets", () => {
  beforeEach(async () => {
    await createAsset(admin, base({ itNo: "NB-002", departmentId: ref.it, brandId: ref.dell }));
    await createAsset(admin, base({ itNo: "NB-001", departmentId: ref.hr, remark: "อยู่ห้องประชุม" }));
    await createAsset(
      admin,
      base({
        itNo: "MN-001",
        assetTypeId: ref.monitor,
        statusId: ref.spare,
        macs: "00:11:22:33:44:55",
      }),
    );
  });

  it("filters by type, department and status", async () => {
    expect((await list({ filters: { assetTypeId: ref.monitor } })).rows.map((r) => r.itNo)).toEqual(
      ["MN-001"],
    );
    expect((await list({ filters: { departmentId: ref.hr } })).rows.map((r) => r.itNo)).toEqual([
      "NB-001",
    ]);
    expect((await list({ filters: { statusId: ref.spare } })).total).toBe(1);
  });

  it("searches numbers, remarks (Thai) and MACs", async () => {
    expect((await list({ q: "nb-00" })).total).toBe(2);
    expect((await list({ q: "ห้องประชุม" })).rows.map((r) => r.itNo)).toEqual(["NB-001"]);
    expect((await list({ q: "22:33" })).rows.map((r) => r.itNo)).toEqual(["MN-001"]);
  });

  it("sorts by a column (including related names) and pages", async () => {
    expect((await list({ sort: "itNo", dir: "desc" })).rows.map((r) => r.itNo)).toEqual([
      "NB-002",
      "NB-001",
      "MN-001",
    ]);
    expect((await list({ sort: "assetType" })).rows[0].assetType).toBe("Monitor");

    const page2 = await list({ pageSize: 25, page: 1 });
    expect(page2.pageCount).toBe(1);
    // A page past the end clamps to the last page instead of showing nothing.
    expect((await list({ page: 9 })).page).toBe(1);
  });
});

describe("permissions", () => {
  it("a normal user cannot read or change assets", async () => {
    const a = await createAsset(admin, base());
    await expectServiceError(listAssets(normal, DEFAULT_PARAMS), "FORBIDDEN");
    await expectServiceError(getAsset(normal, a.id), "FORBIDDEN");
    await expectServiceError(createAsset(normal, base({ itNo: "X" })), "FORBIDDEN");
    await expectServiceError(updateAsset(normal, a.id, base()), "FORBIDDEN");
    await expectServiceError(deleteAsset(normal, a.id), "FORBIDDEN");
    await expectServiceError(
      addAssetPhoto(normal, a.id, { bytes: Buffer.alloc(1), name: "x" }),
      "FORBIDDEN",
    );
  });
});

describe("photos", () => {
  async function pngBytes(width: number, height: number) {
    return sharp({ create: { width, height, channels: 3, background: "#3366cc" } })
      .png()
      .toBuffer();
  }

  it("stores a resized WebP and a thumbnail inside STORAGE_DIR, and logs it", async () => {
    const a = await createAsset(admin, base());
    await fs.rm(photoDir(a.id), { recursive: true, force: true });

    const photo = await addAssetPhoto(admin, a.id, {
      bytes: await pngBytes(3000, 2000),
      name: "front.png",
    });

    const full = await readAssetPhoto(photo.id, "full");
    const thumb = await readAssetPhoto(photo.id, "thumb");
    expect(await sharp(full!).metadata()).toMatchObject({
      format: "webp",
      width: 1600,
      height: 1067,
    });
    expect(await sharp(thumb!).metadata()).toMatchObject({ width: 400, height: 400 });
    expect(path.resolve(photoDir(a.id))).toContain(path.resolve(process.env.STORAGE_DIR!));
    expect(await prisma.auditLog.count({ where: { action: "PHOTO_ADD" } })).toBe(1);

    await deleteAssetPhoto(admin, photo.id);
    expect(await readAssetPhoto(photo.id, "full")).toBeNull();
    expect(await fs.readdir(photoDir(a.id))).toEqual([]);
  });

  it("rejects files that are not images", async () => {
    const a = await createAsset(admin, base());
    await expectServiceError(
      addAssetPhoto(admin, a.id, { bytes: Buffer.from("not an image"), name: "x.jpg" }),
      "INVALID",
    );
    expect(await prisma.assetPhoto.count()).toBe(0);
  });
});
