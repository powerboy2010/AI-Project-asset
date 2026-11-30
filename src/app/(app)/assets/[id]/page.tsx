import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Gate } from "@/components/auth/gate";
import type { SessionUser } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { getAsset } from "@/lib/assets/service";
import { ServiceError } from "@/lib/service-error";
import { th } from "@/messages/th";
import { deleteAssetAction, deletePhotoAction } from "../actions";
import { statusVariant } from "@/lib/assets/status-variant";
import { DeleteAssetButton } from "./delete-asset-button";
import { PhotoManager } from "./photo-manager";

const t = th.assets;
const f = t.fields;
const none = th.common.none;

export default function AssetDetailPage({ params, searchParams }: PageProps<"/assets/[id]">) {
  return (
    <div className="space-y-4">
      <Link href="/assets" className="text-muted-foreground inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" aria-hidden />
        {t.title}
      </Link>
      <Gate admin>
        {(user) => <AssetDetail user={user} params={params} searchParams={searchParams} />}
      </Gate>
    </div>
  );
}

async function AssetDetail({
  user,
  params,
  searchParams,
}: {
  user: SessionUser;
  params: PageProps<"/assets/[id]">["params"];
  searchParams: PageProps<"/assets/[id]">["searchParams"];
}) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const saved = (await searchParams).saved;

  let data: Awaited<ReturnType<typeof getAsset>>;
  try {
    data = await getAsset(user, id);
  } catch (err) {
    if (err instanceof ServiceError && err.code === "NOT_FOUND") notFound();
    throw err;
  }
  const { asset, history } = data;

  const rows: [string, React.ReactNode][] = [
    [f.itNo, asset.itNo],
    [f.accountNo, asset.accountNo ?? none],
    [f.serialNo, asset.serialNo ? <span className="font-mono">{asset.serialNo}</span> : none],
    [f.assetType, asset.assetType.name],
    [f.brand, asset.brand?.name ?? none],
    [f.department, asset.department?.name ?? none],
    [f.location, asset.location?.name ?? none],
    [
      f.status,
      <Badge key="s" variant={statusVariant(asset.status.systemMeaning)}>
        {asset.status.name}
      </Badge>,
    ],
    [
      f.macs,
      asset.macs.length ? (
        <span className="font-mono">{asset.macs.map((m) => m.mac).join(", ")}</span>
      ) : (
        none
      ),
    ],
    [f.loanable, asset.loanable ? t.loanableYes : t.loanableNo],
    [f.createdAt, formatDateTime(asset.createdAt)],
    [f.createdBy, asset.createdBy.fullName],
    [f.updatedAt, formatDateTime(asset.updatedAt)],
    [f.updatedBy, asset.updatedBy?.fullName ?? none],
  ];

  return (
    <div className="space-y-6">
      {saved && (
        <Alert role="status">
          <AlertDescription>{saved === "created" ? t.created : t.updated}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{asset.itNo}</h1>
        <Link href={`/assets/${id}/edit`} className={buttonVariants({ variant: "outline" })}>
          <Pencil aria-hidden />
          {t.edit}
        </Link>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t.detailTitle}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-[max-content_1fr]">
              {rows.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground text-sm">{label}</dt>
                  <dd className="text-sm break-words">{value}</dd>
                </div>
              ))}
              <dt className="text-muted-foreground text-sm">{f.remark}</dt>
              <dd className="text-sm whitespace-pre-wrap">{asset.remark ?? none}</dd>
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{f.photos}</CardTitle>
            </CardHeader>
            <CardContent>
              <PhotoManager
                assetId={asset.id}
                photos={asset.photos.map((p) => ({ id: p.id, originalName: p.originalName }))}
                deleteActions={Object.fromEntries(
                  asset.photos.map((p) => [p.id, deletePhotoAction.bind(null, p.id)]),
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t.loanHistoryTitle}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-sm">{t.loanHistoryPending}</p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t.historyTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t.historyEmpty}</p>
          ) : (
            <ol className="space-y-4">
              {history.map((log) => (
                <li key={String(log.id)} className="border-l-2 pl-3">
                  <p className="text-sm">
                    <span className="font-medium">{t.auditAction[log.action] ?? log.action}</span>
                    <span className="text-muted-foreground">
                      {" · "}
                      {log.actor?.fullName ?? none}
                      {" · "}
                      {formatDateTime(log.at)}
                    </span>
                  </p>
                  {log.action === "UPDATE" && <ChangeList before={log.before} after={log.after} />}
                  {(log.action === "PHOTO_ADD" || log.action === "PHOTO_DELETE") && (
                    <p className="text-muted-foreground text-xs">
                      {String(
                        ((log.after ?? log.before) as { photo?: string } | null)?.photo ?? "",
                      )}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      <DeleteAssetButton action={deleteAssetAction.bind(null, asset.id)} />
    </div>
  );
}

function show(v: unknown): string {
  if (v === null || v === undefined || v === "") return none;
  if (typeof v === "boolean") return v ? t.loanableYes : t.loanableNo;
  return String(v);
}

function ChangeList({ before, after }: { before: unknown; after: unknown }) {
  const b = (before ?? {}) as Record<string, unknown>;
  const a = (after ?? {}) as Record<string, unknown>;
  return (
    <ul className="mt-1 space-y-0.5 text-xs">
      {Object.keys(a).map((key) => (
        <li key={key}>
          <span className="text-muted-foreground">{f[key] ?? key}: </span>
          <span className="line-through opacity-70">{show(b[key])}</span>
          {" → "}
          <span>{show(a[key])}</span>
        </li>
      ))}
    </ul>
  );
}
