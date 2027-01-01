import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { FormField, type Choice } from "@/components/forms/form-field";
import { assetConditions } from "@/lib/asset-records";
import { formatStatus } from "@/lib/record-format";
import { useReportIncident, useReviewIncident } from "@/hooks/useMaintenance";
import type { RowActionDialog } from "@/shared/record-row-menu";
import { incidentSchema, needsVerifiedCondition, reviewSchema } from "../../lib/maintenance.schema";
import { maintenanceTypeOptions, type Report } from "../../lib/maintenance.types";
import { MaintenanceDialog, MaintenanceForm, type MaintenanceDialogProps } from "../../components/form-dialog";

const conditionOptions = assetConditions.map((value) => ({ value, label: formatStatus(value) }));
const reviewStatusOptions = [
  { value: "UNDER_REVIEW", label: "Under review" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "REJECTED", label: "Rejected" },
];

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
        <FormField {...fields} name="maintenanceType" label="Maintenance Type" type="select" options={maintenanceTypeOptions} required />
      )}
      <FormField {...fields} name="incidentDate" label="Incident Date" type="date" todayLimit="max" required />
      <FormField {...fields} name="description" label="Description" type="textarea" required />
    </MaintenanceForm>
  );
}

export function ReviewReport({ report, onSaved, dialog }: {
  report: Report;
  onSaved?: () => void;
  dialog?: RowActionDialog;
}) {
  return (
    <MaintenanceDialog
      compact responsive label="Review Report"
      trigger={dialog ? null : undefined}
      control={dialog?.control}
      onCloseAutoFocus={dialog?.onCloseAutoFocus}
      onSaved={onSaved}
    >
      {(close, saved) => <ReviewForm report={report} close={close} saved={saved} />}
    </MaintenanceDialog>
  );
}

function ReviewForm({ report, close, saved }: {
  report: Report;
  close: () => void;
  saved: () => void;
}) {
  const mutation = useReviewIncident(report.id);
  const form = useForm({
    resolver: zodResolver(reviewSchema(report)),
    defaultValues: { resolution: report.resolution ?? "", status: "UNDER_REVIEW", verifiedCondition: "" },
  });
  const status = useWatch({ control: form.control, name: "status" });
  const pending = form.formState.isSubmitting;
  const fields = { control: form.control, disabled: pending, wrapSelectLabel: true };
  return (
    <MaintenanceForm label="Save Review" pending={pending} error={mutation.error} onCancel={close}
      onSubmit={form.handleSubmit(async (values) => {
        try {
          await mutation.mutateAsync({
            status: values.status,
            resolution: values.resolution,
            verifiedCondition: report.reportType === "DAMAGE" ? values.verifiedCondition || undefined : undefined,
          });
          toast.success(`Incident report DHR-${report.id} reviewed`);
          saved();
        } catch {
          // The mutation error is displayed in the form.
        }
      })}
    >
      <FormField {...fields} name="status" label="Report Status" type="select" options={reviewStatusOptions} required />
      <FormField {...fields} name="resolution" label="Resolution" type="textarea" required />
      {report.reportType === "DAMAGE" && (
        <FormField
          {...fields} name="verifiedCondition" label="Verified Asset Condition" type="select"
          options={conditionOptions}
          required={needsVerifiedCondition(report, status)}
        />
      )}
    </MaintenanceForm>
  );
}
