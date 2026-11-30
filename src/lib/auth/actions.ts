"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { MIN_PASSWORD_LENGTH, SESSION_COOKIE } from "./config";
import { clearSessionCookie, getSession } from "./current-user";
import { deleteSessionByToken } from "./session";
import { writeAudit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { changeOwnPassword } from "@/lib/users/service";
import { fieldErrorsFrom, toActionError, type ActionState } from "@/lib/action-state";
import { th } from "@/messages/th";

export async function logoutAction() {
  const session = await getSession();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await deleteSessionByToken(token);
  if (session) {
    await writeAudit(prisma, {
      actorId: session.user.id,
      action: "LOGOUT",
      entity: "Login",
      entityId: session.user.username,
    });
  }
  await clearSessionCookie();
  redirect("/login");
}

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, th.users.errors.currentPasswordWrong),
    newPassword: z.string().min(MIN_PASSWORD_LENGTH, th.users.errors.passwordTooShort),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: th.account.mismatch,
  });

export async function changePasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await getSession();
  if (!session) redirect("/login");

  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const wasForced = session.user.mustChangePassword;
  try {
    await changeOwnPassword(session.user, { ...parsed.data, keepSessionId: session.sessionId });
  } catch (err) {
    return toActionError(err);
  }
  if (wasForced) redirect("/");
  return { ok: true, message: th.account.changed };
}
