"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/form/form-status";
import { initialActionState, type ActionState } from "@/lib/action-types";
import { th } from "@/messages/th";

export function DeleteAssetButton({
  action,
}: {
  action: (prev: ActionState) => Promise<ActionState>;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!window.confirm(th.assets.deleteConfirm)) e.preventDefault();
      }}
      className="space-y-2 border-t pt-6"
    >
      <Button type="submit" variant="destructive" disabled={pending}>
        <Trash2 aria-hidden />
        {th.assets.delete}
      </Button>
      <FormStatus state={state} />
    </form>
  );
}
