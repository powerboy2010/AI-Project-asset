import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Gate } from "@/components/auth/gate";
import type { SessionUser } from "@/lib/auth/session";
import { FILTER_KEYS, PAGE_SIZES, parseListParams, type FilterKey } from "@/lib/assets/list-params";
import { listAssets } from "@/lib/assets/service";
import { referenceOptions } from "@/lib/reference/service";
import { th } from "@/messages/th";
import { selectClass } from "@/components/form/select-class";
import { AssetTable } from "./asset-table";

const t = th.assets;

export default function AssetsPage({ searchParams }: PageProps<"/assets">) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{t.title}</h1>
        <Link href="/assets/new" className={buttonVariants()}>
          <Plus aria-hidden />
          {t.add}
        </Link>
      </div>
      <Gate admin>{(user) => <AssetsSection user={user} searchParams={searchParams} />}</Gate>
    </div>
  );
}

const FILTER_LABEL: Record<FilterKey, string> = {
  assetTypeId: t.fields.assetType,
  brandId: t.fields.brand,
  departmentId: t.fields.department,
  locationId: t.fields.location,
  statusId: t.fields.status,
};

async function AssetsSection({
  user,
  searchParams,
}: {
  user: SessionUser;
  searchParams: PageProps<"/assets">["searchParams"];
}) {
  const raw = await searchParams;
  const params = parseListParams(raw);
  const [result, options] = await Promise.all([listAssets(user, params), referenceOptions()]);
  const filterOptions: Record<FilterKey, { id: number; name: string }[]> = {
    assetTypeId: options.assetTypes,
    brandId: options.brands,
    departmentId: options.departments,
    locationId: options.locations,
    statusId: options.statuses,
  };
  const hasFilters =
    params.q || Object.keys(params.filters).length > 0 || params.loanable !== undefined;

  return (
    <div className="space-y-4">
      {raw.deleted === "1" && (
        <Alert role="status">
          <AlertDescription>{t.deleted}</AlertDescription>
        </Alert>
      )}

      {/* Plain GET form: works without JavaScript and keeps the state in the URL. */}
      <form className="space-y-3" role="search">
        <div className="flex max-w-xl gap-2">
          <Input
            name="q"
            defaultValue={params.q}
            placeholder={t.searchPlaceholder}
            aria-label={th.common.search}
          />
          <Button type="submit" aria-label={th.common.search}>
            <Search aria-hidden />
          </Button>
        </div>
        <details open={Object.keys(params.filters).length > 0 || params.loanable !== undefined}>
          <summary className="text-muted-foreground cursor-pointer text-sm">{t.filters}</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FILTER_KEYS.map((key) => (
              <div key={key} className="space-y-1">
                <Label htmlFor={`f-${key}`}>{FILTER_LABEL[key]}</Label>
                <select
                  id={`f-${key}`}
                  name={key}
                  defaultValue={params.filters[key] ?? ""}
                  className={selectClass}
                >
                  <option value="">{t.all}</option>
                  {filterOptions[key].map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            <div className="space-y-1">
              <Label htmlFor="f-loanable">{t.fields.loanable}</Label>
              <select
                id="f-loanable"
                name="loanable"
                defaultValue={params.loanable === undefined ? "" : params.loanable ? "yes" : "no"}
                className={selectClass}
              >
                <option value="">{t.all}</option>
                <option value="yes">{t.loanableYes}</option>
                <option value="no">{t.loanableNo}</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="f-pageSize">{t.perPage}</Label>
              <select
                id="f-pageSize"
                name="pageSize"
                defaultValue={params.pageSize}
                className={selectClass}
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <Button type="submit" variant="outline">
              {th.common.search}
            </Button>
            {hasFilters && (
              <Link href="/assets" className={buttonVariants({ variant: "ghost" })}>
                {t.clearFilters}
              </Link>
            )}
          </div>
        </details>
        {/* Keep the current sort when searching. */}
        {params.sort !== "itNo" && <input type="hidden" name="sort" value={params.sort} />}
        {params.dir !== "asc" && <input type="hidden" name="dir" value={params.dir} />}
      </form>

      <AssetTable
        rows={result.rows}
        params={params}
        page={result.page}
        pageCount={result.pageCount}
        total={result.total}
      />
    </div>
  );
}
