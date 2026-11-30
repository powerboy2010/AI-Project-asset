// The only way to change asset data. Every create / update / delete goes through here so it is
// validated the same way and always lands in the audit log (design: "no edit without a trace").
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { assertAdmin, isUniqueViolation, ServiceError, type Actor } from "@/lib/service-error";
import { th } from "@/messages/th";
import type { AssetListParams, SortKey } from "./list-params";
import { parseMacList } from "./mac";

const e = th.assets.errors;

export type AssetInput = {
  itNo: string;
  accountNo?: string | null;
  serialNo?: string | null;
  assetTypeId: number;
  brandId?: number | null;
  departmentId?: number | null;
  locationId?: number | null;
  statusId: number;
  remark?: string | null;
  loanable?: boolean;
  /** Free text: one or more MACs separated by new lines / commas. */
  macs?: string;
};

const detailInclude = {
  assetType: true,
  brand: true,
  department: true,
  location: true,
  status: true,
  macs: { orderBy: { mac: "asc" } },
} satisfies Prisma.AssetInclude;

type AssetWithRefs = Prisma.AssetGetPayload<{ include: typeof detailInclude }>;

/**
 * What the audit log stores: names, not ids, so history stays readable after a value is renamed
 * or removed. Field keys match th.assets.fields for display.
 */
export function assetSnapshot(a: AssetWithRefs) {
  return {
    itNo: a.itNo,
    accountNo: a.accountNo,
    serialNo: a.serialNo,
    assetType: a.assetType.name,
    brand: a.brand?.name ?? null,
    department: a.department?.name ?? null,
    location: a.location?.name ?? null,
    status: a.status.name,
    macs: a.macs.map((m) => m.mac).join(", "),
    remark: a.remark,
    loanable: a.loanable,
  } satisfies Prisma.InputJsonValue;
}

function text(v: string | null | undefined, max: number, field: string): string | null {
  const s = (v ?? "").trim();
  if (s.length > max) throw new ServiceError("INVALID", e.tooLong, field);
  return s || null;
}

/** Validate and normalize input; checks referenced lookups exist and numbers are unused. */
async function prepare(input: AssetInput, excludeId?: number) {
  const itNo = text(input.itNo, 50, "itNo");
  if (!itNo) throw new ServiceError("INVALID", e.itNoRequired, "itNo");
  const accountNo = text(input.accountNo, 50, "accountNo");
  const serialNo = text(input.serialNo, 100, "serialNo");
  const remark = text(input.remark, 2000, "remark");

  const { macs, invalid } = parseMacList(input.macs ?? "");
  if (invalid.length) throw new ServiceError("INVALID", e.macFormat(invalid[0]), "macs");

  const [type, status, brand, department, location] = await Promise.all([
    prisma.assetType.findUnique({ where: { id: input.assetTypeId } }),
    prisma.assetStatus.findUnique({ where: { id: input.statusId } }),
    input.brandId ? prisma.brand.findUnique({ where: { id: input.brandId } }) : null,
    input.departmentId ? prisma.department.findUnique({ where: { id: input.departmentId } }) : null,
    input.locationId ? prisma.location.findUnique({ where: { id: input.locationId } }) : null,
  ]);
  if (!type) throw new ServiceError("INVALID", e.typeRequired, "assetTypeId");
  if (!status) throw new ServiceError("INVALID", e.statusRequired, "statusId");
  if (
    (input.brandId && !brand) ||
    (input.departmentId && !department) ||
    (input.locationId && !location)
  ) {
    throw new ServiceError("INVALID", e.badReference);
  }

  // Friendly per-field duplicate messages; the partial unique indexes are the real guarantee.
  const notSelf = excludeId ? { id: { not: excludeId } } : {};
  const dupes: [string, string | null, string][] = [
    ["itNo", itNo, e.itNoTaken],
    ["serialNo", serialNo, e.serialTaken],
    ["accountNo", accountNo, e.accountTaken],
  ];
  for (const [field, value, message] of dupes) {
    if (!value) continue;
    const clash = await prisma.asset.findFirst({
      where: { [field]: value, deletedAt: null, ...notSelf },
      select: { id: true },
    });
    if (clash) throw new ServiceError("CONFLICT", message, field);
  }

  return {
    data: {
      itNo,
      accountNo,
      serialNo,
      remark,
      assetTypeId: type.id,
      statusId: status.id,
      brandId: brand?.id ?? null,
      departmentId: department?.id ?? null,
      locationId: location?.id ?? null,
      loanable: input.loanable ?? false,
    },
    macs,
  };
}

function duplicateError(err: unknown): never {
  if (isUniqueViolation(err)) {
    // Lost a race with someone saving the same number at the same moment.
    const target = JSON.stringify((err as { meta?: unknown }).meta ?? "");
    if (target.includes("serialNo")) throw new ServiceError("CONFLICT", e.serialTaken, "serialNo");
    if (target.includes("accountNo"))
      throw new ServiceError("CONFLICT", e.accountTaken, "accountNo");
    throw new ServiceError("CONFLICT", e.itNoTaken, "itNo");
  }
  throw err;
}

// ---------- mutations ----------

export async function createAsset(actor: Actor, input: AssetInput) {
  assertAdmin(actor);
  const { data, macs } = await prepare(input);
  try {
    return await prisma.$transaction(async (tx) => {
      const asset = await tx.asset.create({
        data: { ...data, createdById: actor.id, macs: { create: macs.map((mac) => ({ mac })) } },
        include: detailInclude,
      });
      await writeAudit(tx, {
        actorId: actor.id,
        action: "CREATE",
        entity: "Asset",
        entityId: asset.id,
        after: assetSnapshot(asset),
      });
      return asset;
    });
  } catch (err) {
    duplicateError(err);
  }
}

export async function updateAsset(actor: Actor, id: number, input: AssetInput) {
  assertAdmin(actor);
  const before = await prisma.asset.findFirst({
    where: { id, deletedAt: null },
    include: detailInclude,
  });
  if (!before) throw new ServiceError("NOT_FOUND", e.notFound);
  const { data, macs } = await prepare(input, id);

  try {
    return await prisma.$transaction(async (tx) => {
      await tx.assetMac.deleteMany({ where: { assetId: id } });
      const after = await tx.asset.update({
        where: { id },
        data: { ...data, updatedById: actor.id, macs: { create: macs.map((mac) => ({ mac })) } },
        include: detailInclude,
      });
      const b = assetSnapshot(before);
      const a = assetSnapshot(after);
      const changed = (Object.keys(a) as (keyof typeof a)[]).filter((k) => b[k] !== a[k]);
      if (changed.length > 0) {
        // Store only the fields that changed, so the history reads "status: Spare -> In use".
        await writeAudit(tx, {
          actorId: actor.id,
          action: "UPDATE",
          entity: "Asset",
          entityId: id,
          before: Object.fromEntries(changed.map((k) => [k, b[k]])),
          after: Object.fromEntries(changed.map((k) => [k, a[k]])),
        });
      }
      return after;
    });
  } catch (err) {
    duplicateError(err);
  }
}

export async function deleteAsset(actor: Actor, id: number) {
  assertAdmin(actor);
  const asset = await prisma.asset.findFirst({
    where: { id, deletedAt: null },
    include: detailInclude,
  });
  if (!asset) throw new ServiceError("NOT_FOUND", e.notFound);
  await prisma.$transaction(async (tx) => {
    await tx.asset.update({
      where: { id },
      data: { deletedAt: new Date(), updatedById: actor.id },
    });
    await writeAudit(tx, {
      actorId: actor.id,
      action: "DELETE",
      entity: "Asset",
      entityId: id,
      before: assetSnapshot(asset),
    });
  });
}

// ---------- queries ----------

function orderBy(sort: SortKey, dir: "asc" | "desc"): Prisma.AssetOrderByWithRelationInput[] {
  const byName = (rel: "assetType" | "brand" | "department" | "location" | "status") => ({
    [rel]: { name: dir },
  });
  const primary: Prisma.AssetOrderByWithRelationInput =
    sort === "assetType" ||
    sort === "brand" ||
    sort === "department" ||
    sort === "location" ||
    sort === "status"
      ? byName(sort)
      : sort === "accountNo" || sort === "serialNo"
        ? { [sort]: { sort: dir, nulls: "last" } }
        : { [sort]: dir };
  // Stable order between pages.
  return [primary, { id: "asc" }];
}

export function listWhere(p: AssetListParams): Prisma.AssetWhereInput {
  const where: Prisma.AssetWhereInput = { deletedAt: null, ...p.filters };
  if (p.loanable !== undefined) where.loanable = p.loanable;
  if (p.q) {
    const contains = { contains: p.q, mode: "insensitive" as const };
    where.OR = [
      { itNo: contains },
      { accountNo: contains },
      { serialNo: contains },
      { remark: contains },
      { macs: { some: { mac: contains } } },
    ];
  }
  return where;
}

export async function listAssets(actor: Actor, p: AssetListParams) {
  assertAdmin(actor);
  const where = listWhere(p);
  const total = await prisma.asset.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / p.pageSize));
  const page = Math.min(p.page, pageCount);
  const rows = await prisma.asset.findMany({
    where,
    orderBy: orderBy(p.sort, p.dir),
    skip: (page - 1) * p.pageSize,
    take: p.pageSize,
    include: {
      ...detailInclude,
      photos: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take: 1, select: { id: true } },
    },
  });
  return {
    total,
    page,
    pageCount,
    rows: rows.map((a) => ({
      id: a.id,
      itNo: a.itNo,
      accountNo: a.accountNo,
      serialNo: a.serialNo,
      assetType: a.assetType.name,
      brand: a.brand?.name ?? null,
      department: a.department?.name ?? null,
      location: a.location?.name ?? null,
      status: a.status.name,
      statusMeaning: a.status.systemMeaning,
      loanable: a.loanable,
      macs: a.macs.map((m) => m.mac),
      remark: a.remark,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
      photoId: a.photos[0]?.id ?? null,
    })),
  };
}
export type AssetListResult = Awaited<ReturnType<typeof listAssets>>;
export type AssetListRow = AssetListResult["rows"][number];

export async function getAsset(actor: Actor, id: number) {
  assertAdmin(actor);
  const asset = await prisma.asset.findFirst({
    where: { id, deletedAt: null },
    include: {
      ...detailInclude,
      createdBy: { select: { fullName: true, username: true } },
      updatedBy: { select: { fullName: true, username: true } },
      photos: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
    },
  });
  if (!asset) throw new ServiceError("NOT_FOUND", e.notFound);
  const history = await prisma.auditLog.findMany({
    where: { entity: "Asset", entityId: String(id) },
    orderBy: { at: "desc" },
    take: 50,
    include: { actor: { select: { fullName: true, username: true } } },
  });
  return { asset, history };
}
