"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormStatus } from "@/components/form/form-status";
import { initialActionState, type ActionState } from "@/lib/action-types";
import { th } from "@/messages/th";

const t = th.users;

type Department = { id: number; name: string };
type Defaults = {
  username?: string;
  fullName?: string;
  email?: string | null;
  departmentId?: number | null;
  role?: "ADMIN" | "USER";
};

const selectClass =
  "border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-3";

/** Create mode shows username + initial password; edit mode shows profile fields only. */
export function UserForm({
  mode,
  action,
  departments,
  defaults = {},
}: {
  mode: "create" | "edit";
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  departments: Department[];
  defaults?: Defaults;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  const err = (name: string) => ({
    "aria-invalid": !!state.fieldErrors?.[name],
    "aria-describedby": state.fieldErrors?.[name] ? `${name}-error` : undefined,
  });

  return (
    <form action={formAction} className="max-w-lg space-y-4">
      {mode === "create" ? (
        <div className="space-y-2">
          <Label htmlFor="username">{t.username}</Label>
          <Input
            id="username"
            name="username"
            autoCapitalize="none"
            autoComplete="off"
            required
            defaultValue={defaults.username}
            {...err("username")}
          />
          <FieldError state={state} name="username" />
        </div>
      ) : (
        <div className="space-y-1">
          <p className="text-sm font-medium">{t.username}</p>
          <p className="text-muted-foreground">{defaults.username}</p>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="fullName">{t.fullName}</Label>
        <Input
          id="fullName"
          name="fullName"
          required
          defaultValue={defaults.fullName}
          {...err("fullName")}
        />
        <FieldError state={state} name="fullName" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">{t.email}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          defaultValue={defaults.email ?? ""}
          {...err("email")}
        />
        <FieldError state={state} name="email" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="departmentId">{t.department}</Label>
          <select
            id="departmentId"
            name="departmentId"
            defaultValue={defaults.departmentId ?? ""}
            className={selectClass}
          >
            <option value="">{t.noDepartment}</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="role">{t.role}</Label>
          <select
            id="role"
            name="role"
            defaultValue={defaults.role ?? "USER"}
            className={selectClass}
          >
            <option value="USER">{th.role.USER}</option>
            <option value="ADMIN">{th.role.ADMIN}</option>
          </select>
        </div>
      </div>

      {mode === "create" && (
        <div className="space-y-2">
          <Label htmlFor="password">{t.initialPassword}</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            {...err("password")}
          />
          <p className="text-muted-foreground text-xs">{t.initialPasswordHint}</p>
          <FieldError state={state} name="password" />
        </div>
      )}

      <FormStatus state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? th.common.saving : th.common.save}
      </Button>
    </form>
  );
}
