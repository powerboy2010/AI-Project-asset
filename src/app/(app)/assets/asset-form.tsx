"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormStatus } from "@/components/form/form-status";
import { selectClass } from "@/components/form/select-class";
import { useFormAction } from "@/components/form/use-form-action";
import type { ActionState } from "@/lib/action-types";
import type { ReferenceOptions } from "@/lib/reference/service";
import { th } from "@/messages/th";

const t = th.assets;
const f = t.fields;

export type AssetFormDefaults = {
  itNo?: string;
  accountNo?: string | null;
  serialNo?: string | null;
  assetTypeId?: number;
  brandId?: number | null;
  departmentId?: number | null;
  locationId?: number | null;
  statusId?: number;
  macs?: string[];
  remark?: string | null;
  loanable?: boolean;
};

export function AssetForm({
  action,
  options,
  defaults = {},
  submitLabel = th.common.save,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  options: ReferenceOptions;
  defaults?: AssetFormDefaults;
  submitLabel?: string;
}) {
  const { state, onSubmit, pending } = useFormAction(action);
  const invalid = (name: string) => ({
    "aria-invalid": !!state.fieldErrors?.[name],
    "aria-describedby": state.fieldErrors?.[name] ? `${name}-error` : undefined,
  });

  const field = (name: string, label: string, control: ReactNode, hint?: string) => (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      {control}
      {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
      <FieldError state={state} name={name} />
    </div>
  );

  const select = (
    name: string,
    rows: { id: number; name: string }[],
    value: number | null | undefined,
    required: boolean,
  ) => (
    <select
      id={name}
      name={name}
      defaultValue={value ?? ""}
      required={required}
      className={selectClass}
      {...invalid(name)}
    >
      <option value="">{required ? t.select : t.notSelected}</option>
      {rows.map((r) => (
        <option key={r.id} value={r.id}>
          {r.name}
        </option>
      ))}
    </select>
  );

  // Default status for a new asset: "In use".
  const defaultStatus =
    defaults.statusId ?? options.statuses.find((s) => s.systemMeaning === "IN_USE")?.id;

  return (
    <form onSubmit={onSubmit} className="max-w-3xl space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        {field(
          "itNo",
          `${f.itNo} *`,
          <Input
            id="itNo"
            name="itNo"
            required
            maxLength={50}
            defaultValue={defaults.itNo}
            {...invalid("itNo")}
          />,
        )}
        {field(
          "accountNo",
          f.accountNo,
          <Input
            id="accountNo"
            name="accountNo"
            maxLength={50}
            defaultValue={defaults.accountNo ?? ""}
            {...invalid("accountNo")}
          />,
        )}
        {field(
          "assetTypeId",
          `${f.assetType} *`,
          select("assetTypeId", options.assetTypes, defaults.assetTypeId, true),
        )}
        {field("brandId", f.brand, select("brandId", options.brands, defaults.brandId, false))}
        {field(
          "serialNo",
          f.serialNo,
          <Input
            id="serialNo"
            name="serialNo"
            maxLength={100}
            defaultValue={defaults.serialNo ?? ""}
            {...invalid("serialNo")}
          />,
        )}
        {field(
          "statusId",
          `${f.status} *`,
          select("statusId", options.statuses, defaultStatus, true),
        )}
        {field(
          "departmentId",
          f.department,
          select("departmentId", options.departments, defaults.departmentId, false),
        )}
        {field(
          "locationId",
          f.location,
          select("locationId", options.locations, defaults.locationId, false),
        )}
      </div>

      {field(
        "macs",
        f.macs,
        <textarea
          id="macs"
          name="macs"
          rows={3}
          defaultValue={defaults.macs?.join("\n") ?? ""}
          className={`${selectClass} h-auto py-2 font-mono`}
          {...invalid("macs")}
        />,
        t.macHint,
      )}

      {field(
        "remark",
        f.remark,
        <textarea
          id="remark"
          name="remark"
          rows={4}
          maxLength={2000}
          defaultValue={defaults.remark ?? ""}
          className={`${selectClass} h-auto py-2`}
          {...invalid("remark")}
        />,
        t.remarkHint,
      )}

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="loanable"
          defaultChecked={defaults.loanable ?? false}
          className="size-4"
        />
        {t.loanableYes}
      </label>

      <p className="text-muted-foreground text-xs">{t.autoFieldsHint}</p>
      <FormStatus state={state} />
      <Button type="submit" disabled={pending}>
        {pending ? th.common.saving : submitLabel}
      </Button>
    </form>
  );
}
