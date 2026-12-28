import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/forms/form-field";
import { assetConditions } from "@/lib/asset-records";
import { choices } from "@/shared/record-action";
import type { RowActionDialog } from "@/shared/record-row-menu";
import { useReviewIncident } from "../hooks/useMaintenance";
import { needsVerifiedCondition, reviewSchema } from "../lib/maintenance.schema";
import type { Report } from "../lib/maintenance.types";
import { MaintenanceDialog, MaintenanceForm } from "./MaintenanceDialog";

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
      <FormField {...fields} name="status" label="Report Status" type="select" options={choices("UNDER_REVIEW", "RESOLVED", "REJECTED")} required />
      <FormField {...fields} name="resolution" label="Resolution" type="textarea" required />
      {report.reportType === "DAMAGE" && (
        <FormField
          {...fields} name="verifiedCondition" label="Verified Asset Condition" type="select"
          options={choices(...assetConditions)}
          required={needsVerifiedCondition(report, status)}
        />
      )}
    </MaintenanceForm>
  );
}
