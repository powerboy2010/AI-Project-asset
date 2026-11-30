import "server-only";
import { ServiceError } from "@/lib/service-error";
import { th } from "@/messages/th";
import type { ActionState } from "./action-types";

export type { ActionState } from "./action-types";

/** Turn expected service errors into a message for the form; log anything unexpected. */
export function toActionError(err: unknown): ActionState {
  if (err instanceof ServiceError) {
    return err.field ? { fieldErrors: { [err.field]: err.message } } : { error: err.message };
  }
  console.error(err);
  return { error: th.common.unexpectedError };
}

/** First zod issue per field, keyed by field name. */
export function fieldErrorsFrom(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
