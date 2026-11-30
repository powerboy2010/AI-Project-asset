"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/current-user";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/config";
import {
  createUser,
  deleteUser,
  resetPassword,
  setBlocked,
  unlockLogin,
  updateUser,
} from "@/lib/users/service";
import { fieldErrorsFrom, toActionError, type ActionState } from "@/lib/action-state";
import { th } from "@/messages/th";

const e = th.users.errors;

const userFields = z.object({
  fullName: z.string().trim().min(1, e.fullNameRequired).max(200),
  email: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === "" || z.email().safeParse(v).success, e.emailFormat),
  departmentId: z
    .string()
    .optional()
    .transform((v) => (v ? Number(v) : null)),
  role: z.enum(["ADMIN", "USER"]),
});

const createSchema = userFields.extend({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,50}$/, e.usernameFormat),
  password: z.string().min(MIN_PASSWORD_LENGTH, e.passwordTooShort),
});

export async function createUserAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireUser();
  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  let id: string;
  try {
    id = (await createUser(actor, parsed.data)).id;
  } catch (err) {
    return toActionError(err);
  }
  revalidatePath("/users");
  redirect(`/users/${id}?created=1`);
}

export async function updateUserAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireUser();
  const parsed = userFields.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  try {
    await updateUser(actor, id, parsed.data);
  } catch (err) {
    return toActionError(err);
  }
  revalidatePath("/users");
  return { ok: true, message: th.users.updated };
}

export async function resetPasswordAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requireUser();
  const parsed = z
    .object({ password: z.string().min(MIN_PASSWORD_LENGTH, e.passwordTooShort) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  try {
    await resetPassword(actor, id, parsed.data.password);
  } catch (err) {
    return toActionError(err);
  }
  return { ok: true, message: th.users.passwordReset };
}

/** Block / unblock / unlock / delete: buttons without fields. */
export async function userCommandAction(
  id: string,
  command: "block" | "unblock" | "unlock" | "delete",
  _prev: ActionState,
): Promise<ActionState> {
  const actor = await requireUser();
  try {
    if (command === "block") await setBlocked(actor, id, true);
    if (command === "unblock") await setBlocked(actor, id, false);
    if (command === "unlock") await unlockLogin(actor, id);
    if (command === "delete") await deleteUser(actor, id);
  } catch (err) {
    return toActionError(err);
  }
  revalidatePath("/users");
  if (command === "delete") redirect("/users");
  const message = {
    block: th.users.blocked,
    unblock: th.users.unblocked,
    unlock: th.users.unlocked,
  }[command];
  return { ok: true, message };
}
