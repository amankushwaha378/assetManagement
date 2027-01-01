import { zodResolver } from "@hookform/resolvers/zod";
import { Wrench } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ConfirmAction } from "@/components/common/feedback";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { formatStatus, nameOf } from "@/lib/record-format";
import { assetConditions } from "@/lib/asset-records";
import type { RowActionDialog } from "@/shared/record-row-menu";
import { useCreateMaintenanceTask, useMaintenanceAssets, useUpdateMaintenanceTask } from "@/hooks/useMaintenance";
import { completionSchema, createTaskSchema, technicianSchema } from "../../lib/maintenance.schema";
import { isOpenReport, maintenanceTypeOptions, type Report, type Staff, type Task } from "../../lib/maintenance.types";
import { MaintenanceDialog, MaintenanceForm } from "../../components/form-dialog";

const conditionOptions = assetConditions.map((value) => ({ value, label: formatStatus(value) }));

export function CreateTask({ staff, reports, fromReport, close, onCloseAutoFocus }: {
  staff: Staff[];
  reports: Report[];
  fromReport?: Report;
  close?: () => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const [open, setOpen] = useState(Boolean(fromReport));
  return (
    <MaintenanceDialog
      responsive
      label="Create Maintenance Task"
      description={fromReport ? `DHR-${fromReport.id} · ${fromReport.asset.assetTag}` : "Schedule preventive or corrective maintenance for a physical asset."}
      trigger={fromReport ? null : <Button><Wrench data-icon="inline-start" />Create Task</Button>}
      control={{
        open,
        onOpenChange: (next) => {
          setOpen(next);
          if (!next) close?.();
        },
      }}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      {(cancel, saved) => (
        <CreateTaskForm staff={staff} reports={reports} fromReport={fromReport} close={cancel} saved={saved} />
      )}
    </MaintenanceDialog>
  );
}

function CreateTaskForm({ staff, reports, fromReport, close, saved }: {
  staff: Staff[];
  reports: Report[];
  fromReport?: Report;
  close: () => void;
  saved: () => void;
}) {
  const assets = useMaintenanceAssets(!fromReport);
  const mutation = useCreateMaintenanceTask();
  const form = useForm({
    resolver: zodResolver(createTaskSchema(Boolean(fromReport))),
    defaultValues: {
      assetId: "", technicianId: "", damageReportId: "",
      maintenanceType: fromReport?.maintenanceType ?? "CORRECTIVE",
      description: fromReport?.description ?? "",
    },
  });
  const pending = form.formState.isSubmitting;
  const fields = { control: form.control, disabled: pending, wrapSelectLabel: true };
  const assetOptions = (assets.data ?? [])
    .filter((asset) => !asset.hasActiveMaintenanceTask && !["RETIRED", "LOST"].includes(asset.status))
    .map((asset) => ({ value: String(asset.id), label: asset.displayName }));
  const issueOptions = reports
    .filter((report) => report.reportType === "DAMAGE" && report.asset.status !== "LOST" && isOpenReport(report))
    .map((report) => ({ value: String(report.id), label: `DHR-${report.id} · ${report.asset.assetTag}` }));

  return (
    <MaintenanceForm label="Create Task" pending={pending} error={mutation.error} onCancel={close}
      onSubmit={form.handleSubmit(async (values) => {
        const result = await mutation.mutateAsync({
          assetId: fromReport?.assetId ?? Number(values.assetId),
          damageReportId: fromReport?.id ?? (values.damageReportId ? Number(values.damageReportId) : undefined),
          maintenanceType: values.maintenanceType,
          technicianId: values.technicianId ? Number(values.technicianId) : undefined,
          description: values.description,
        }).catch(() => undefined);
        if (!result) return;
        toast.success(result.message ?? "Changes saved");
        saved();
      })}
    >
      {!fromReport && <FormField {...fields} name="assetId" label="Asset" type="select" options={assetOptions} required />}
      <FormField {...fields} name="maintenanceType" label="Maintenance Type" type="select" options={maintenanceTypeOptions} required />
      <FormField {...fields} name="technicianId" label="Assigned Technician" type="select"
        options={staff.map((person) => ({ value: String(person.id), label: nameOf(person) }))}
      />
      {!fromReport && (
        <FormField {...fields} name="damageReportId" label="Related Damage Report (Optional)" type="select" options={issueOptions} />
      )}
      <FormField {...fields} name="description" label="Description" type="textarea" required />
    </MaintenanceForm>
  );
}

export function TechnicianAssignment({ task, staff, secondary = false, onSaved, dialog }: {
  task: Task;
  staff: Staff[];
  secondary?: boolean;
  onSaved?: () => void;
  dialog?: RowActionDialog;
}) {
  const label = task.technician ? "Reassign Technician" : "Assign Technician";
  return (
    <MaintenanceDialog
      compact responsive label={label}
      trigger={dialog ? null : <Button size="sm" variant={secondary ? "outline" : "default"}>{label}</Button>}
      control={dialog?.control}
      onCloseAutoFocus={dialog?.onCloseAutoFocus}
      onSaved={onSaved}
    >
      {(close, saved) => <TechnicianForm task={task} staff={staff} label={label} close={close} saved={saved} />}
    </MaintenanceDialog>
  );
}

function TechnicianForm({ task, staff, label, close, saved }: {
  task: Task;
  staff: Staff[];
  label: string;
  close: () => void;
  saved: () => void;
}) {
  const mutation = useUpdateMaintenanceTask(task.id);
  const current = task.technician;
  const options = current && !staff.some((person) => person.id === current.id) ? [...staff, current] : staff;
  const form = useForm({
    resolver: zodResolver(technicianSchema),
    defaultValues: { technicianId: current ? String(current.id) : "unassigned" },
  });
  const pending = form.formState.isSubmitting;

  return (
    <MaintenanceForm label={label} pending={pending} error={mutation.error} onCancel={close}
      onSubmit={form.handleSubmit(async ({ technicianId }) => {
        const unassigned = technicianId === "unassigned";
        const result = await mutation.mutateAsync({ technicianId: unassigned ? null : Number(technicianId) }).catch(() => undefined);
        if (!result) return;
        const technician = options.find((person) => String(person.id) === technicianId);
        toast.success(
          unassigned ? `Technician removed from MNT-${task.id}`
            : technician ? `MNT-${task.id} assigned to ${nameOf(technician)}`
              : `Technician assignment updated for MNT-${task.id}`,
        );
        saved();
      })}
    >
      <FormField control={form.control} name="technicianId" label="Technician" type="select"
        options={[
          { value: "unassigned", label: "Unassigned" },
          ...options.map((person) => ({ value: String(person.id), label: nameOf(person) })),
        ]}
        required disabled={pending} wrapSelectLabel
      />
    </MaintenanceForm>
  );
}

export function CompleteTask({ task, dialog, onSaved }: {
  task: Task;
  dialog?: RowActionDialog;
  onSaved?: () => void;
}) {
  return (
    <MaintenanceDialog compact responsive label="Complete Task"
      description="Record the condition after the work. Damaged or non-functional assets stay under repair."
      trigger={dialog ? null : undefined}
      control={dialog?.control}
      onCloseAutoFocus={dialog?.onCloseAutoFocus}
      onSaved={onSaved}
    >
      {(close, saved) => <CompletionForm task={task} close={close} saved={saved} />}
    </MaintenanceDialog>
  );
}

function CompletionForm({ task, close, saved }: {
  task: Task;
  close: () => void;
  saved: () => void;
}) {
  const mutation = useUpdateMaintenanceTask(task.id);
  const form = useForm({
    resolver: zodResolver(completionSchema),
    defaultValues: { cost: String(task.cost), completionNotes: "", resultingCondition: "" },
  });
  const pending = form.formState.isSubmitting;
  const fields = { control: form.control, disabled: pending, wrapSelectLabel: true };
  return (
    <MaintenanceForm label="Complete Task" pending={pending} error={mutation.error} onCancel={close}
      onSubmit={form.handleSubmit(async ({ cost, completionNotes, resultingCondition }) => {
        const result = await mutation.mutateAsync({
          status: "COMPLETED",
          cost: cost ? Number(cost) : undefined,
          completionNotes,
          resultingCondition,
        }).catch(() => undefined);
        if (!result) return;
        toast.success(`Maintenance task MNT-${task.id} completed`);
        saved();
      })}
    >
      <FormField {...fields} name="cost" label="Repair Cost ($)" type="number" />
      <FormField {...fields} name="completionNotes" label="Completion Notes" type="textarea" required />
      <FormField {...fields} name="resultingCondition" label="Resulting Condition" type="select" options={conditionOptions} required />
    </MaintenanceForm>
  );
}

export function TaskConfirmation({ task, action, dialog, onSaved }: {
  task: Task;
  action: "start" | "cancel";
  dialog?: RowActionDialog;
  onSaved?: () => void;
}) {
  const mutation = useUpdateMaintenanceTask(task.id);
  const cancelling = action === "cancel";
  const label = cancelling ? "Cancel Task" : "Start Task";
  const variant = cancelling ? "destructive" : "default";
  const description = !cancelling ? "Start work on this asset."
    : task.maintenanceType === "CORRECTIVE"
      ? "Cancelling this repair keeps the asset under repair. You can schedule follow-up work or retire the asset once all open work is closed."
      : "Cancel this preventive maintenance task?";
  return (
    <ConfirmAction
      title={label}
      confirmLabel={label}
      variant={variant}
      description={description}
      trigger={dialog ? undefined : <Button variant={variant} size="sm" disabled={mutation.isPending}>{label}</Button>}
      control={dialog?.control}
      restoreFocus={dialog?.restoreFocus}
      onConfirm={async () => {
        await mutation.mutateAsync({ status: cancelling ? "CANCELLED" : "IN_PROGRESS" });
        toast.success(`Maintenance task MNT-${task.id} ${cancelling ? "cancelled" : "started"}`);
        onSaved?.();
      }}
    />
  );
}
