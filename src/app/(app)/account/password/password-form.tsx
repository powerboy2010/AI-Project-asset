"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormStatus } from "@/components/form/form-status";
import { initialActionState } from "@/lib/action-types";
import { changePasswordAction } from "@/lib/auth/actions";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/config";
import { th } from "@/messages/th";

const fields = [
  { name: "currentPassword", label: th.account.currentPassword, autoComplete: "current-password" },
  { name: "newPassword", label: th.account.newPassword, autoComplete: "new-password" },
  { name: "confirmPassword", label: th.account.confirmPassword, autoComplete: "new-password" },
] as const;

export function PasswordForm() {
  const [state, formAction, pending] = useActionState(changePasswordAction, initialActionState);
  return (
    <form action={formAction} className="max-w-sm space-y-4">
      {fields.map((f) => (
        <div key={f.name} className="space-y-2">
          <Label htmlFor={f.name}>{f.label}</Label>
          <Input
            id={f.name}
            name={f.name}
            type="password"
            autoComplete={f.autoComplete}
            required
            aria-invalid={!!state.fieldErrors?.[f.name]}
            aria-describedby={state.fieldErrors?.[f.name] ? `${f.name}-error` : undefined}
          />
          {f.name === "newPassword" && (
            <p className="text-muted-foreground text-xs">{th.account.hint(MIN_PASSWORD_LENGTH)}</p>
          )}
          <FieldError state={state} name={f.name} />
        </div>
      ))}
      <FormStatus state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? th.common.saving : th.common.save}
      </Button>
    </form>
  );
}
