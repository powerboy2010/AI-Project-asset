"use client";

import { useActionState, useEffect, useRef } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError, FormStatus } from "@/components/form/form-status";
import { initialActionState, type ActionState } from "@/lib/action-types";
import { th } from "@/messages/th";

type FormAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

export function AddReferenceForm({ action, label }: { action: FormAction; label: string }) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} action={formAction} className="space-y-2">
      <div className="flex max-w-md gap-2">
        <Input
          name="name"
          placeholder={th.reference.addPlaceholder}
          aria-label={`${th.reference.add} ${label}`}
          required
          maxLength={100}
          aria-invalid={!!state.fieldErrors?.name}
        />
        <Button type="submit" disabled={pending}>
          {th.reference.add}
        </Button>
      </div>
      <FieldError state={state} name="name" />
      <FormStatus state={state} />
    </form>
  );
}

export function RenameForm({ action, name }: { action: FormAction; name: string }) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="space-y-1">
      <div className="flex gap-2">
        <Input
          name="name"
          defaultValue={name}
          required
          maxLength={100}
          aria-label={`${th.reference.rename} ${name}`}
          aria-invalid={!!state.fieldErrors?.name || !!state.error}
          className="min-w-0"
        />
        <Button type="submit" variant="outline" disabled={pending}>
          {th.common.save}
        </Button>
      </div>
      <FieldError state={state} name="name" />
      {state.error && <p className="text-destructive text-sm">{state.error}</p>}
    </form>
  );
}

export function DeleteButton({
  action,
  name,
}: {
  action: (prev: ActionState) => Promise<ActionState>;
  name: string;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!window.confirm(th.reference.deleteConfirm(name))) e.preventDefault();
      }}
    >
      <Button
        type="submit"
        variant="ghost"
        size="icon-sm"
        disabled={pending}
        aria-label={`${th.reference.delete} ${name}`}
      >
        <Trash2 aria-hidden />
      </Button>
      {state.error && (
        <p role="alert" className="text-destructive max-w-xs text-sm">
          {state.error}
        </p>
      )}
    </form>
  );
}
