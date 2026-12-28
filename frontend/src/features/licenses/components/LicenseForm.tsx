import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RecordAction } from "@/shared/record-action";
import type { RowActionDialog } from "@/shared/record-row-menu";
import { useSaveLicense } from "../hooks/useLicenses";
import { createFields, editFields } from "../lib/license-fields";
import type { License, LicenseInput } from "../lib/licenses.types";

function licenseInput(fields: Record<string, unknown>): LicenseInput {
  return {
    name: fields.name as string,
    vendor: fields.vendor as string,
    licenseKey: fields.licenseKey as string | undefined,
    totalSeats: fields.totalSeats as number,
    purchaseDate: fields.purchaseDate as string | undefined,
    expiryDate: fields.expiryDate as string | undefined,
    cost: fields.cost as number | undefined,
  };
}

export function EditLicense({
  license,
  control,
  onCloseAutoFocus,
  onSaved,
}: {
  license: License;
  control: RowActionDialog["control"];
  onCloseAutoFocus: RowActionDialog["onCloseAutoFocus"];
  onSaved?: () => void;
}) {
  const saveLicense = useSaveLicense(license.id);
  const initial = Object.fromEntries(
    editFields.flatMap(({ name }) => {
      const value = license[name as keyof License];
      return name !== "licenseKey" && value != null
        ? [[name, String(value)]]
        : [];
    }),
  );
  return (
    <RecordAction
      compact
      responsive
      label="Edit License"
      method="PATCH"
      save={(body) => saveLicense(licenseInput(body))}
      onSaved={onSaved}
      successMessage={`${license.name} updated`}
      fields={editFields}
      initial={initial}
      submitLabel="Save License"
      cancelButton
      twoColumns
      trigger={null}
      control={control}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  );
}

export function CreateLicense() {
  const saveLicense = useSaveLicense();
  return (
    <RecordAction
      responsive
      label="Add Software License"
      save={(body) => saveLicense(licenseInput(body))}
      fields={createFields}
      submitLabel="Save License"
      cancelButton
      twoColumns
      trigger={
        <Button>
          <Plus data-icon="inline-start" />
          Add License
        </Button>
      }
    />
  );
}
