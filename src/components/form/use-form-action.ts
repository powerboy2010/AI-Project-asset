"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { initialActionState, type ActionState } from "@/lib/action-types";

/**
 * Like useActionState for a <form>, but keeps what the user typed when the server returns a
 * validation error. (React resets uncontrolled fields after a form `action` completes, which
 * would wipe a long form just because one field was wrong.)
 */
export function useFormAction(
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>,
) {
  const [state, dispatch, pending] = useActionState(action, initialActionState);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  };
  return { state, onSubmit, pending };
}
