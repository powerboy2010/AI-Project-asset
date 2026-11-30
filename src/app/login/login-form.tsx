"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormStatus } from "@/components/form/form-status";
import { initialActionState } from "@/lib/action-types";
import { th } from "@/messages/th";
import { loginAction } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState(loginAction, initialActionState);
  return (
    <form action={formAction} className="space-y-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <div className="space-y-2">
        <Label htmlFor="username">{th.auth.username}</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          required
          autoFocus
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">{th.auth.password}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      <FormStatus state={state} />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? th.auth.submitting : th.auth.submit}
      </Button>
    </form>
  );
}
