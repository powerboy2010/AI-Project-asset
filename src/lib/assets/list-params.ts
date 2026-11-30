// URL search params <-> asset list query. Shared by the page (server) and the table (client).

export const SORT_KEYS = [
  "itNo",
  "accountNo",
  "serialNo",
  "assetType",
  "brand",
  "department",
  "location",
  "status",
  "createdAt",
  "updatedAt",
] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export const PAGE_SIZES = [25, 50, 100] as const;

export const FILTER_KEYS = [
  "assetTypeId",
  "brandId",
  "departmentId",
  "locationId",
  "statusId",
] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export type AssetListParams = {
  q: string;
  filters: Partial<Record<FilterKey, number>>;
  loanable?: boolean;
  sort: SortKey;
  dir: "asc" | "desc";
  page: number;
  pageSize: number;
};

export const DEFAULT_PARAMS: AssetListParams = {
  q: "",
  filters: {},
  sort: "itNo",
  dir: "asc",
  page: 1,
  pageSize: 25,
};

type RawParams = Record<string, string | string[] | undefined>;

function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function positiveInt(v: string | undefined): number | undefined {
  if (!v || !/^\d+$/.test(v)) return undefined;
  const n = Number(v);
  return n > 0 && Number.isSafeInteger(n) ? n : undefined;
}

/** Parse untrusted URL params; anything invalid falls back to the default. */
export function parseListParams(raw: RawParams): AssetListParams {
  const filters: AssetListParams["filters"] = {};
  for (const key of FILTER_KEYS) {
    const n = positiveInt(one(raw[key]));
    if (n) filters[key] = n;
  }
  const sort = one(raw.sort);
  const pageSize = positiveInt(one(raw.pageSize));
  const loanable = one(raw.loanable);
  return {
    q: (one(raw.q) ?? "").trim().slice(0, 100),
    filters,
    loanable: loanable === "yes" ? true : loanable === "no" ? false : undefined,
    sort: (SORT_KEYS as readonly string[]).includes(sort ?? "")
      ? (sort as SortKey)
      : DEFAULT_PARAMS.sort,
    dir: one(raw.dir) === "desc" ? "desc" : "asc",
    page: positiveInt(one(raw.page)) ?? 1,
    pageSize: (PAGE_SIZES as readonly number[]).includes(pageSize ?? 0)
      ? pageSize!
      : DEFAULT_PARAMS.pageSize,
  };
}

/** Build a query string, leaving out defaults so URLs stay short. */
export function toSearchParams(p: AssetListParams): URLSearchParams {
  const sp = new URLSearchParams();
  if (p.q) sp.set("q", p.q);
  for (const key of FILTER_KEYS) {
    const v = p.filters[key];
    if (v) sp.set(key, String(v));
  }
  if (p.loanable !== undefined) sp.set("loanable", p.loanable ? "yes" : "no");
  if (p.sort !== DEFAULT_PARAMS.sort) sp.set("sort", p.sort);
  if (p.dir !== DEFAULT_PARAMS.dir) sp.set("dir", p.dir);
  if (p.page > 1) sp.set("page", String(p.page));
  if (p.pageSize !== DEFAULT_PARAMS.pageSize) sp.set("pageSize", String(p.pageSize));
  return sp;
}
