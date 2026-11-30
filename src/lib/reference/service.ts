import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { assertAdmin, isUniqueViolation, ServiceError, type Actor } from "@/lib/service-error";
import { th } from "@/messages/th";

/** The five lookup tables used by the asset register. */
export const REFERENCE_KINDS = [
  "assetType",
  "brand",
  "department",
  "location",
  "assetStatus",
] as const;
export type ReferenceKind = (typeof REFERENCE_KINDS)[number];

const ENTITY: Record<ReferenceKind, string> = {
  assetType: "AssetType",
  brand: "Brand",
  department: "Department",
  location: "Location",
  assetStatus: "AssetStatus",
};

/** Asset column that points at each kind. */
const ASSET_FK: Record<
  ReferenceKind,
  "assetTypeId" | "brandId" | "departmentId" | "locationId" | "statusId"
> = {
  assetType: "assetTypeId",
  brand: "brandId",
  department: "departmentId",
  location: "locationId",
  assetStatus: "statusId",
};

const e = th.reference.errors;

export function isReferenceKind(value: string): value is ReferenceKind {
  return (REFERENCE_KINDS as readonly string[]).includes(value);
}

export type ReferenceRow = {
  id: number;
  name: string;
  /** Active (not deleted) assets using it. */
  assetCount: number;
  systemMeaning?: string;
};

// Prisma delegates for the 5 tables share this shape; a small adapter keeps the service generic.
function table(kind: ReferenceKind) {
  const t = {
    assetType: prisma.assetType,
    brand: prisma.brand,
    department: prisma.department,
    location: prisma.location,
    assetStatus: prisma.assetStatus,
  }[kind] as unknown as {
    findMany(args: object): Promise<{ id: number; name: string; systemMeaning?: string }[]>;
    findUnique(args: object): Promise<{ id: number; name: string } | null>;
    create(args: object): Promise<{ id: number; name: string }>;
    update(args: object): Promise<{ id: number; name: string }>;
    delete(args: object): Promise<unknown>;
  };
  return t;
}

function cleanName(name: string): string {
  const v = name.trim().replace(/\s+/g, " ");
  if (!v) throw new ServiceError("INVALID", e.nameRequired, "name");
  if (v.length > 100) throw new ServiceError("INVALID", e.nameTooLong, "name");
  return v;
}

/** All values of one kind with how many active assets use each. Readable by any signed-in user. */
export async function listReference(kind: ReferenceKind): Promise<ReferenceRow[]> {
  const orderBy =
    kind === "assetStatus" || kind === "assetType"
      ? [{ sortOrder: "asc" as const }, { name: "asc" as const }]
      : [{ name: "asc" as const }];
  const [rows, counts] = await Promise.all([
    table(kind).findMany({ orderBy }),
    prisma.asset.groupBy({
      by: [ASSET_FK[kind]],
      where: { deletedAt: null },
      _count: { _all: true },
    }),
  ]);
  const byId = new Map<number | null, number>(
    counts.map((c) => [c[ASSET_FK[kind]] as number | null, c._count._all]),
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    assetCount: byId.get(r.id) ?? 0,
    ...(r.systemMeaning ? { systemMeaning: r.systemMeaning } : {}),
  }));
}

/** Options for selects in forms and filters. */
export async function referenceOptions() {
  const [assetTypes, brands, departments, locations, statuses] = await Promise.all([
    prisma.assetType.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.brand.findMany({ orderBy: { name: "asc" } }),
    prisma.department.findMany({ orderBy: { name: "asc" } }),
    prisma.location.findMany({ orderBy: { name: "asc" } }),
    prisma.assetStatus.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);
  const pick = (rows: { id: number; name: string }[]) => rows.map(({ id, name }) => ({ id, name }));
  return {
    assetTypes: pick(assetTypes),
    brands: pick(brands),
    departments: pick(departments),
    locations: pick(locations),
    statuses: statuses.map(({ id, name, systemMeaning }) => ({ id, name, systemMeaning })),
  };
}
export type ReferenceOptions = Awaited<ReturnType<typeof referenceOptions>>;

export async function createReference(actor: Actor, kind: ReferenceKind, name: string) {
  assertAdmin(actor);
  if (kind === "assetStatus") throw new ServiceError("INVALID", e.statusFixed);
  const value = cleanName(name);
  try {
    return await prisma.$transaction(async (tx) => {
      const delegate = (
        tx as unknown as Record<
          ReferenceKind,
          { create(a: object): Promise<{ id: number; name: string }> }
        >
      )[kind];
      const row = await delegate.create({ data: { name: value } });
      await writeAudit(tx, {
        actorId: actor.id,
        action: "CREATE",
        entity: ENTITY[kind],
        entityId: row.id,
        after: { name: row.name },
      });
      return row;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ServiceError("CONFLICT", e.duplicate, "name");
    throw err;
  }
}

export async function renameReference(actor: Actor, kind: ReferenceKind, id: number, name: string) {
  assertAdmin(actor);
  const value = cleanName(name);
  const before = await table(kind).findUnique({ where: { id } });
  if (!before) throw new ServiceError("NOT_FOUND", e.notFound);
  if (before.name === value) return before;
  try {
    return await prisma.$transaction(async (tx) => {
      const delegate = (
        tx as unknown as Record<
          ReferenceKind,
          { update(a: object): Promise<{ id: number; name: string }> }
        >
      )[kind];
      const row = await delegate.update({ where: { id }, data: { name: value } });
      await writeAudit(tx, {
        actorId: actor.id,
        action: "UPDATE",
        entity: ENTITY[kind],
        entityId: id,
        before: { name: before.name },
        after: { name: row.name },
      });
      return row;
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ServiceError("CONFLICT", e.duplicate, "name");
    throw err;
  }
}

/**
 * Delete a value nobody uses. Assets that were soft-deleted still point at it (their history
 * must stay readable), so they count too; departments are also used by user accounts.
 */
export async function deleteReference(actor: Actor, kind: ReferenceKind, id: number) {
  assertAdmin(actor);
  if (kind === "assetStatus") throw new ServiceError("INVALID", e.statusFixed);
  const row = await table(kind).findUnique({ where: { id } });
  if (!row) throw new ServiceError("NOT_FOUND", e.notFound);

  const [assets, users] = await Promise.all([
    prisma.asset.count({ where: { [ASSET_FK[kind]]: id } }),
    kind === "department" ? prisma.user.count({ where: { departmentId: id } }) : Promise.resolve(0),
  ]);
  if (assets > 0 || users > 0) throw new ServiceError("CONFLICT", e.inUse(assets, users));

  await prisma.$transaction(async (tx) => {
    const delegate = (
      tx as unknown as Record<ReferenceKind, { delete(a: object): Promise<unknown> }>
    )[kind];
    await delegate.delete({ where: { id } });
    await writeAudit(tx, {
      actorId: actor.id,
      action: "DELETE",
      entity: ENTITY[kind],
      entityId: id,
      before: { name: row.name },
    });
  });
}
