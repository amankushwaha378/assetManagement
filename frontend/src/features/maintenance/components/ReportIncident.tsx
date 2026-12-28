import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { FormField, type Choice } from "@/components/forms/form-field";
import { choices } from "@/shared/record-action";
import { useReportIncident } from "../hooks/useMaintenance";
import { incidentSchema } from "../lib/maintenance.schema";
import { MaintenanceDialog, MaintenanceForm, type MaintenanceDialogProps } from "./MaintenanceDialog";

type IncidentProps = MaintenanceDialogProps & {
  assetId?: number;
  assetOptions?: Choice[];
  successMessage?: string;
};

export function ReportIncident({ assetId, assetOptions, successMessage, ...dialog }: IncidentProps) {
  return (
    <MaintenanceDialog {...dialog}>
      {(close, saved) => (
        <IncidentForm
          assetId={assetId}
          assetOptions={assetOptions}
          responsive={dialog.responsive}
          successMessage={successMessage}
          close={close}
          saved={saved}
        />
      )}
    </MaintenanceDialog>
  );
}

function IncidentForm({
  assetId, assetOptions, responsive, successMessage, close, saved,
}: Pick<IncidentProps, "assetId" | "assetOptions" | "responsive" | "successMessage"> & {
  close: () => void;
  saved: () => void;
}) {
  const mutation = useReportIncident();
  const form = useForm({
    resolver: zodResolver(incidentSchema(assetId !== undefined)),
    defaultValues: { assetId: "", reportType: "DAMAGE", maintenanceType: "CORRECTIVE", incidentDate: "", description: "" },
  });
  const damage = useWatch({ control: form.control, name: "reportType" }) === "DAMAGE";
  const pending = form.formState.isSubmitting;
  const fields = { control: form.control, disabled: pending, wrapSelectLabel: responsive };
  return (
    <MaintenanceForm
      label="Submit Report"
      pending={pending}
      error={mutation.error}
      onCancel={close}
      onSubmit={form.handleSubmit(async (values) => {
        try {
          const response = await mutation.mutateAsync({
            assetId: assetId ?? Number(values.assetId),
            reportType: values.reportType,
            maintenanceType: values.reportType === "DAMAGE" ? values.maintenanceType : undefined,
            incidentDate: values.incidentDate,
            description: values.description,
          });
          toast.success(successMessage ?? response.message ?? "Changes saved");
          saved();
        } catch {
          // The mutation error is displayed in the form.
        }
      })}
    >
      {assetId === undefined && (
        <FormField {...fields} name="assetId" label="Asset" type="select" options={assetOptions} required />
      )}
      <FormField
        {...fields} name="reportType" label="Report Type" type="select" required
        options={[
          { value: "DAMAGE", label: "Physical Damage" },
          { value: "LOSS", label: "Lost or Stolen" },
        ]}
      />
      {damage && (
        <FormField {...fields} name="maintenanceType" label="Maintenance Type" type="select" options={choices("CORRECTIVE", "PREVENTIVE")} required />
      )}
      <FormField {...fields} name="incidentDate" label="Incident Date" type="date" todayLimit="max" required />
      <FormField {...fields} name="description" label="Description" type="textarea" required />
    </MaintenanceForm>
  );
}
