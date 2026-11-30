"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, ImageOff } from "lucide-react";
import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toSearchParams, type AssetListParams, type SortKey } from "@/lib/assets/list-params";
import type { AssetListRow } from "@/lib/assets/service";
import { statusVariant } from "@/lib/assets/status-variant";
import { th } from "@/messages/th";

const f = th.assets.fields;
const none = th.common.none;

/** Where each column hides on small screens (keeps the table usable on a phone). */
const responsive: Partial<Record<string, string>> = {
  photo: "hidden sm:table-cell",
  brand: "hidden lg:table-cell",
  serialNo: "hidden md:table-cell",
  department: "hidden md:table-cell",
  location: "hidden xl:table-cell",
  loanable: "hidden xl:table-cell",
};

// Core features only: sorting and paging are done by the server and live in the URL.
const features = tableFeatures({});
const col = createColumnHelper<typeof features, AssetListRow>();

const columns = col.columns([
  col.display({
    id: "photo",
    header: "",
    cell: ({ row }) =>
      row.original.photoId ? (
        // eslint-disable-next-line @next/next/no-img-element -- served by a protected route
        <img
          src={`/api/photos/${row.original.photoId}?size=thumb`}
          alt=""
          className="size-10 rounded object-cover"
          loading="lazy"
        />
      ) : (
        <div className="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded">
          <ImageOff className="size-4" aria-hidden />
        </div>
      ),
  }),
  col.display({
    id: "itNo",
    header: f.itNo,
    cell: ({ row }) => (
      <Link
        href={`/assets/${row.original.id}`}
        className="font-medium whitespace-nowrap underline-offset-4 hover:underline"
      >
        {row.original.itNo}
      </Link>
    ),
  }),
  col.display({ id: "assetType", header: f.assetType, cell: ({ row }) => row.original.assetType }),
  col.display({ id: "brand", header: f.brand, cell: ({ row }) => row.original.brand ?? none }),
  col.display({
    id: "serialNo",
    header: f.serialNo,
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.serialNo ?? none}</span>,
  }),
  col.display({
    id: "department",
    header: f.department,
    cell: ({ row }) => row.original.department ?? none,
  }),
  col.display({
    id: "location",
    header: f.location,
    cell: ({ row }) => row.original.location ?? none,
  }),
  col.display({
    id: "status",
    header: f.status,
    cell: ({ row }) => (
      <Badge variant={statusVariant(row.original.statusMeaning)}>{row.original.status}</Badge>
    ),
  }),
  col.display({
    id: "loanable",
    header: f.loanable,
    cell: ({ row }) => (row.original.loanable ? th.assets.loanableYes : none),
  }),
]);

const SORTABLE = new Set<string>([
  "itNo",
  "assetType",
  "brand",
  "serialNo",
  "department",
  "location",
  "status",
]);

export function AssetTable({
  rows,
  params,
  page,
  pageCount,
  total,
}: {
  rows: AssetListRow[];
  params: AssetListParams;
  page: number;
  pageCount: number;
  total: number;
}) {
  const table = useTable({ features, columns, data: rows });

  const href = (next: Partial<AssetListParams>) =>
    `/assets?${toSearchParams({ ...params, ...next })}`;

  const sortHref = (key: SortKey) =>
    href({
      sort: key,
      dir: params.sort === key && params.dir === "asc" ? "desc" : "asc",
      page: 1,
    });

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const id = header.column.id;
                  const active = params.sort === id;
                  return (
                    <TableHead
                      key={header.id}
                      className={responsive[id]}
                      aria-sort={
                        active ? (params.dir === "asc" ? "ascending" : "descending") : undefined
                      }
                    >
                      {SORTABLE.has(id) ? (
                        <Link
                          href={sortHref(id as SortKey)}
                          className="hover:text-foreground inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <table.FlexRender header={header} />
                          {active ? (
                            params.dir === "asc" ? (
                              <ArrowUp className="size-3.5" aria-hidden />
                            ) : (
                              <ArrowDown className="size-3.5" aria-hidden />
                            )
                          ) : (
                            <ArrowUpDown className="size-3.5 opacity-40" aria-hidden />
                          )}
                        </Link>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="text-muted-foreground h-24 text-center"
                >
                  {th.assets.empty}
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id} className={responsive[cell.column.id]}>
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <nav
        className="flex flex-wrap items-center justify-between gap-2 text-sm"
        aria-label="pagination"
      >
        <span className="text-muted-foreground">{th.assets.total(total)}</span>
        <div className="flex items-center gap-2">
          <PageLink disabled={page <= 1} href={href({ page: page - 1 })}>
            {th.assets.prev}
          </PageLink>
          <span>{th.assets.page(page, pageCount)}</span>
          <PageLink disabled={page >= pageCount} href={href({ page: page + 1 })}>
            {th.assets.next}
          </PageLink>
        </div>
      </nav>
    </div>
  );
}

function PageLink({
  href,
  disabled,
  children,
}: {
  href: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  const cls = buttonVariants({ variant: "outline", size: "sm" });
  if (disabled) {
    return (
      <span className={cn(cls, "pointer-events-none opacity-50")} aria-disabled>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={cls}>
      {children}
    </Link>
  );
}
