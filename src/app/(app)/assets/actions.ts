"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current-user";
import { createAsset, deleteAsset, updateAsset, type AssetInput } from "@/lib/assets/service";
import { deleteAssetPhoto } from "@/lib/assets/photos";
import { fieldErrorsFrom, toActionError, type ActionState } from "@/lib/action-state";
import { th } from "@/messages/th";

const e = th.assets.errors;

const optionalId = z
  .string()
  .optional()
  .transform((v) => (v && /^\d+$/.test(v) ? Number(v) : null));

const requiredId = (message: string) =>
  z
    .string({ error: message })
    .regex(/^\d+$/, message)
    .transform((v) => Number(v));

const assetSchema = z.object({
  itNo: z.string().trim().min(1, e.itNoRequired).max(50, e.tooLong),
  accountNo: z.string().max(50, e.tooLong).optional(),
  serialNo: z.string().max(100, e.tooLong).optional(),
  assetTypeId: requiredId(e.typeRequired),
  statusId: requiredId(e.statusRequired),
  brandId: optionalId,
  departmentId: optionalId,
  locationId: optionalId,
  macs: z.string().max(2000).optional(),
  remark: z.string().max(2000, e.tooLong).optional(),
  loanable: z
    .string()
    .optional()
    .transform((v) => v === "on"),
});

function parse(formData: FormData): { data?: AssetInput; state?: ActionState } {
  const parsed = assetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { state: { fieldErrors: fieldErrorsFrom(parsed.error.issues) } };
  return { data: parsed.data };
}

export async function createAssetAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireUser();
  const { data, state } = parse(formData);
  if (!data) return state!;
  let id: number;
  try {
    id = (await createAsset(actor, data)).id;
  } catch (err) {
    return toActionError(err);
  }
  revalidatePath("/assets");
  redirect(`/assets/${id}?saved=created`);
}

export async function updateAssetAction(
  id: number,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireUser();
  const { data, state } = parse(formData);
  if (!data) return state!;
  try {
    await updateAsset(actor, id, data);
  } catch (err) {
    return toActionError(err);
  }
  revalidatePath("/assets");
  redirect(`/assets/${id}?saved=updated`);
}

export async function deleteAssetAction(id: number, _prev: ActionState): Promise<ActionState> {
  const actor = await requireUser();
  try {
    await deleteAsset(actor, id);
  } catch (err) {
    return toActionError(err);
  }
  revalidatePath("/assets");
  redirect("/assets?deleted=1");
}

export async function deletePhotoAction(photoId: number, _prev: ActionState): Promise<ActionState> {
  const actor = await requireUser();
  let assetId: number;
  try {
    assetId = await deleteAssetPhoto(actor, photoId);
  } catch (err) {
    return toActionError(err);
  }
  revalidatePath(`/assets/${assetId}`);
  return { ok: true };
}
