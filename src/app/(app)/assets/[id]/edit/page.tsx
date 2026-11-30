import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Gate } from "@/components/auth/gate";
import type { SessionUser } from "@/lib/auth/session";
import { getAsset } from "@/lib/assets/service";
import { referenceOptions } from "@/lib/reference/service";
import { ServiceError } from "@/lib/service-error";
import { th } from "@/messages/th";
import { updateAssetAction } from "../../actions";
import { AssetForm } from "../../asset-form";

export default function EditAssetPage({ params }: PageProps<"/assets/[id]/edit">) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{th.assets.editTitle}</h1>
      <Gate admin>{(user) => <EditSection user={user} params={params} />}</Gate>
    </div>
  );
}

async function EditSection({
  user,
  params,
}: {
  user: SessionUser;
  params: PageProps<"/assets/[id]/edit">["params"];
}) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  let asset;
  try {
    ({ asset } = await getAsset(user, id));
  } catch (err) {
    if (err instanceof ServiceError && err.code === "NOT_FOUND") notFound();
    throw err;
  }
  return (
    <div className="space-y-4">
      <Link
        href={`/assets/${id}`}
        className="text-muted-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {asset.itNo}
      </Link>
      <AssetForm
        action={updateAssetAction.bind(null, id)}
        options={await referenceOptions()}
        defaults={{
          itNo: asset.itNo,
          accountNo: asset.accountNo,
          serialNo: asset.serialNo,
          assetTypeId: asset.assetTypeId,
          brandId: asset.brandId,
          departmentId: asset.departmentId,
          locationId: asset.locationId,
          statusId: asset.statusId,
          macs: asset.macs.map((m) => m.mac),
          remark: asset.remark,
          loanable: asset.loanable,
        }}
      />
    </div>
  );
}
