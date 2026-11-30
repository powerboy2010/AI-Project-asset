"use client";

import { CircleCheck, CircleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { ActionState } from "@/lib/action-types";

/** Shows the form-level result of an action (success message or error). */
export function FormStatus({ state }: { state: ActionState }) {
  if (state.error) {
    return (
      <Alert variant="destructive" role="alert">
        <CircleAlert />
        <AlertDescription>{state.error}</AlertDescription>
      </Alert>
    );
  }
  if (state.ok && state.message) {
    return (
      <Alert role="status">
        <CircleCheck />
        <AlertDescription>{state.message}</AlertDescription>
      </Alert>
    );
  }
  return null;
}

export function FieldError({ state, name }: { state: ActionState; name: string }) {
  const message = state.fieldErrors?.[name];
  if (!message) return null;
  return (
    <p id={`${name}-error`} className="text-destructive text-sm">
      {message}
    </p>
  );
}
