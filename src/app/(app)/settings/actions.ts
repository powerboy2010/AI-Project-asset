"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/current-user";
import {
  createReference,
  deleteReference,
  isReferenceKind,
  renameReference,
} from "@/lib/reference/service";
import { toActionError, type ActionState } from "@/lib/action-state";
import { th } from "@/messages/th";

function kindOrThrow(kind: string) {
  if (!isReferenceKind(kind)) throw new Error(`Unknown reference kind: ${kind}`);
  return kind;
}

export async function addReferenceAction(
  kind: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireUser();
  try {
    await createReference(actor, kindOrThrow(kind), String(formData.get("name") ?? ""));
  } catch (err) {
    return toActionError(err);
  }
  revalidatePath("/settings");
  return { ok: true, message: th.reference.added };
}

export async function renameReferenceAction(
  kind: string,
  id: number,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireUser();
  try {
    await renameReference(actor, kindOrThrow(kind), id, String(formData.get("name") ?? ""));
  } catch (err) {
    return toActionError(err);
  }
  revalidatePath("/settings");
  return { ok: true, message: th.reference.renamed };
}

export async function deleteReferenceAction(
  kind: string,
  id: number,
  _prev: ActionState,
): Promise<ActionState> {
  const actor = await requireUser();
  try {
    await deleteReference(actor, kindOrThrow(kind), id);
  } catch (err) {
    return toActionError(err);
  }
  revalidatePath("/settings");
  return { ok: true, message: th.reference.deleted };
}
