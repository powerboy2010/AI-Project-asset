import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Gate } from "@/components/auth/gate";
import { referenceOptions } from "@/lib/reference/service";
import { th } from "@/messages/th";
import { createAssetAction } from "../actions";
import { AssetForm } from "../asset-form";

export default function NewAssetPage() {
  return (
    <div className="space-y-4">
      <Link href="/assets" className="text-muted-foreground inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" aria-hidden />
        {th.assets.title}
      </Link>
      <h1 className="text-2xl font-semibold">{th.assets.newTitle}</h1>
      <Gate admin>
        {async () => <AssetForm action={createAssetAction} options={await referenceOptions()} />}
      </Gate>
    </div>
  );
}
