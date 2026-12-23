import type { ComponentProps } from "react";
import {
  choices,
  RecordAction,
  type ActionField,
} from "@/shared/record-action";
import type { Choice } from "@/components/forms/form-field";

export const maintenanceTypeField: ActionField = {
  name: "maintenanceType",
  label: "Maintenance Type",
  type: "select",
  options: choices("CORRECTIVE", "PREVENTIVE"),
  required: true,
};

export function ReportIncident({
  assetId,
  assetOptions,
  ...action
}: Pick<
  ComponentProps<typeof RecordAction>,
  | "label"
  | "description"
  | "compact"
  | "responsive"
  | "trigger"
  | "control"
  | "onSaved"
  | "successMessage"
  | "onCloseAutoFocus"
> & {
  assetId?: number;
  assetOptions?: Choice[];
}) {
  return (
    <RecordAction
      {...action}
      endpoint="/damage-reports"
      body={assetId === undefined ? undefined : { assetId }}
      cancelButton
      submitLabel="Submit Report"
      submitVariant="default"
      initial={{ reportType: "DAMAGE", maintenanceType: "CORRECTIVE" }}
      fields={[
        ...(assetId === undefined
          ? [
              {
                name: "assetId",
                label: "Asset",
                type: "select",
                required: true,
                options: assetOptions,
                encode: Number,
              } satisfies ActionField,
            ]
          : []),
        {
          name: "reportType",
          label: "Report Type",
          type: "select",
          required: true,
          options: [
            { value: "DAMAGE", label: "Physical Damage" },
            { value: "LOSS", label: "Lost or Stolen" },
          ],
        },
        {
          ...maintenanceTypeField,
          showWhen: { field: "reportType", value: "DAMAGE" },
        },
        {
          name: "incidentDate",
          label: "Incident Date",
          type: "date",
          todayLimit: "max",
          required: true,
        },
        {
          name: "description",
          label: "Description",
          type: "textarea",
          required: true,
          minLength: 5,
          maxLength: 1000,
        },
      ]}
    />
  );
}
