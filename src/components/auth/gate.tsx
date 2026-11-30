import { Suspense, type ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { isAdmin, requireUser } from "@/lib/auth/current-user";
import type { SessionUser } from "@/lib/auth/session";
import { th } from "@/messages/th";

type GateProps = {
  /** Only ADMIN may see the content; others get a "no permission" message. */
  admin?: boolean;
  /** Allow users who still must change their password (only the change-password page). */
  allowPasswordChange?: boolean;
  children: (user: SessionUser) => ReactNode | Promise<ReactNode>;
};

/**
 * Checks the signed-in user on every request (session read happens at request time, so it sits
 * behind Suspense as Cache Components requires) and renders the page content for that user.
 */
export function Gate(props: GateProps) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">{th.common.loading}</p>}>
      <GateInner {...props} />
    </Suspense>
  );
}

async function GateInner({ admin, allowPasswordChange, children }: GateProps) {
  const user = await requireUser({ allowPasswordChange });
  if (admin && !isAdmin(user)) return <Forbidden />;
  return children(user);
}

export function Forbidden() {
  return (
    <div className="flex max-w-md flex-col items-start gap-2" role="alert">
      <ShieldAlert className="text-destructive size-8" aria-hidden />
      <h1 className="text-xl font-semibold">{th.common.forbiddenTitle}</h1>
      <p className="text-muted-foreground">{th.common.forbiddenBody}</p>
    </div>
  );
}
