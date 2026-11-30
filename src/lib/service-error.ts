import { th } from "@/messages/th";

/** Who is performing the action. Comes from requireUser() in the server action. */
export type Actor = { id: string; role: "ADMIN" | "USER" };

/** Expected, user-facing failures. Server actions turn these into form messages. */
export class ServiceError extends Error {
  constructor(
    public readonly code: "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "INVALID",
    message: string,
    /** Field the error belongs to, so the form can show it next to the input. */
    public readonly field?: string,
  ) {
    super(message);
  }
}

export function assertAdmin(actor: Actor) {
  if (actor.role !== "ADMIN") throw new ServiceError("FORBIDDEN", th.common.forbiddenAction);
}

export function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && err.code === "P2002";
}
