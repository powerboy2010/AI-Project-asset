"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormStatus } from "@/components/form/form-status";
import { initialActionState, type ActionState } from "@/lib/action-types";
import { th } from "@/messages/th";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

export function ResetPasswordForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-2">
      <Label htmlFor="reset-password">{th.users.resetPassword}</Label>
      <div className="flex max-w-sm gap-2">
        <Input
          id="reset-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={!!state.fieldErrors?.password}
        />
        <Button type="submit" variant="outline" disabled={pending}>
          {th.common.save}
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">{th.users.resetPasswordHint}</p>
      <FieldError state={state} name="password" />
      <FormStatus state={state} />
    </form>
  );
}

/** One-click account command (block, unblock, unlock, delete). */
export function CommandButton({
  action,
  label,
  hint,
  confirmText,
  destructive,
}: {
  action: Action;
  label: string;
  hint?: string;
  confirmText?: string;
  destructive?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirmText && !window.confirm(confirmText)) e.preventDefault();
      }}
      className="space-y-2"
    >
      <Button type="submit" variant={destructive ? "destructive" : "outline"} disabled={pending}>
        {label}
      </Button>
      {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
      <FormStatus state={state} />
    </form>
  );
}
