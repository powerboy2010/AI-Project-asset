"use server";

import { redirect } from "next/navigation";
import { attemptLogin } from "@/lib/auth/login";
import { requestMeta, setSessionCookie } from "@/lib/auth/current-user";
import type { ActionState } from "@/lib/action-state";
import { th } from "@/messages/th";

/** Only allow redirects back into this app (blocks "//evil.com" and absolute URLs). */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  const meta = await requestMeta();

  const result = await attemptLogin({ username, password, ...meta });
  if (!result.ok) {
    if (result.reason === "THROTTLED")
      return { error: th.auth.throttled(result.retryAfterSeconds) };
    if (result.reason === "BLOCKED") return { error: th.auth.blocked };
    return { error: th.auth.invalid };
  }

  await setSessionCookie(result.token, result.expiresAt);
  redirect(result.user.mustChangePassword ? "/account/password" : safeNext(formData.get("next")));
}
