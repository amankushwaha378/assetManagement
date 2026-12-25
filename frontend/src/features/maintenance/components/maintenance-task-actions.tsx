import { Fragment, useState, type ReactNode } from "react";
import {
  CircleX,
  ClipboardCheck,
  Play,
  UserRoundCog,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { assetConditions, type AssetSummary } from "@/services/assets";
import { DetailSection } from "@/shared/asset-ui";
import {
  choices,
  ConfirmRecordAction,
  RecordAction,
  type ActionField,
} from "@/shared/record-action";
import { maintenanceTypeField } from "@/features/maintenance/components/report-incident";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { modelOf, useRecords, WorkflowStatus } from "@/shared/workflow-ui";
import {
  isOpenReport,
  isOpenTask,
  type Report,
  type Staff,
  type Task,
} from "../maintenance-records";
import { formatStatus, nameOf, stamp } from "@/lib/record-format";
import type {
  RowActionDialog,
  RecordRowAction,
} from "@/shared/record-row-menu";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const dollars = (cost: string | number) => money.format(Number(cost));
export const choice = (
  name: string,
  label: string,
  values: string[],
): ActionField => ({
  name,
  label,
  type: "select",
  options: choices(...values),
  required: true,
});
export const note = (
  name: string,
  label: string,
  length: number,
): ActionField => ({
  name,
  label,
  type: "textarea",
  required: true,
  minLength: length,
  maxLength: 1000,
});
const cost: ActionField = {
  name: "cost",
  label: "Repair Cost ($)",
  type: "number",
};

export function CreateTask({
  staff,
  reports,
  fromReport,
  close,
  onCloseAutoFocus,
}: {
  staff: Staff[];
  reports: Report[];
  fromReport?: Report;
  close?: () => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const [open, setOpen] = useState(Boolean(fromReport));
  const assets = useRecords<AssetSummary>("/assets", open && !fromReport);
  const allowedAssets = (assets.data ?? []).filter(
    (asset) =>
      !asset.hasActiveMaintenanceTask &&
      !["RETIRED", "LOST"].includes(asset.status),
  );
  const assetOptions = allowedAssets.map((asset) => ({
    value: String(asset.id),
    label: asset.displayName,
  }));
  const updateOpen = (next: boolean) => {
    setOpen(next);
    if (!next) close?.();
  };
  const issueOptions = reports.filter(
    (report) =>
      report.reportType === "DAMAGE" &&
      report.asset.status !== "LOST" &&
      isOpenReport(report),
  );
  return (
    <RecordAction
      responsive
      label="Create Maintenance Task"
      submitLabel="Create Task"
      cancelButton
      endpoint="/maintenance-tasks"
      description={
        fromReport
          ? `DHR-${fromReport.id} · ${fromReport.asset.assetTag}`
          : "Schedule preventive or corrective maintenance for a physical asset."
      }
      trigger={
        fromReport ? null : (
          <Button>
            <Wrench data-icon="inline-start" />
            Create Task
          </Button>
        )
      }
      control={{ open, onOpenChange: updateOpen }}
      onCloseAutoFocus={onCloseAutoFocus}
      body={
        fromReport
          ? { assetId: fromReport.assetId, damageReportId: fromReport.id }
          : undefined
      }
      initial={{
        maintenanceType: fromReport?.maintenanceType ?? "CORRECTIVE",
        ...(fromReport ? { description: fromReport.description } : {}),
      }}
      fields={[
        ...(!fromReport
          ? [
              {
                name: "assetId",
                label: "Asset",
                type: "select",
                required: true,
                options: assetOptions,
                encode: Number,
              } as ActionField,
            ]
          : []),
        maintenanceTypeField,
        {
          name: "technicianId",
          label: "Assigned Technician",
          type: "select",
          options: staff.map((person) => ({
            value: String(person.id),
            label: nameOf(person),
          })),
          encode: Number,
        },
        ...(!fromReport
          ? [
              {
                name: "damageReportId",
                label: "Related Damage Report (Optional)",
                type: "select",
                encode: Number,
                options: issueOptions.map((report) => ({
                  value: String(report.id),
                  label: `DHR-${report.id} · ${report.asset.assetTag}`,
                })),
              } as ActionField,
            ]
          : []),
        note("description", "Description", 5),
      ]}
    />
  );
}

export function TechnicianAssignment({
  task,
  staff,
  secondary = false,
  onSaved,
  dialog,
}: {
  task: Task;
  staff: Staff[];
  secondary?: boolean;
  onSaved?: () => void;
  dialog?: RowActionDialog;
}) {
  const label = task.technician ? "Reassign Technician" : "Assign Technician";
  const current = task.technician;
  const options =
    current && !staff.some((person) => person.id === current.id)
      ? [...staff, current]
      : staff;
  return (
    <RecordAction
      compact
      responsive
      label={label}
      submitLabel={label}
      submitVariant="default"
      cancelButton
      endpoint={`/maintenance-tasks/${task.id}`}
      method="PATCH"
      trigger={
        dialog ? null : (
          <Button size="sm" variant={secondary ? "outline" : "default"}>
            {label}
          </Button>
        )
      }
      control={dialog?.control}
      onCloseAutoFocus={dialog?.onCloseAutoFocus}
      onSaved={onSaved}
      successMessage={({ technicianId }) => {
        const technician = options.find(
          (person) => String(person.id) === technicianId,
        );
        if (technicianId === "unassigned")
          return `Technician removed from MNT-${task.id}`;
        return technician
          ? `MNT-${task.id} assigned to ${nameOf(technician)}`
          : `Technician assignment updated for MNT-${task.id}`;
      }}
      initial={{ technicianId: current ? String(current.id) : "unassigned" }}
      fields={[
        {
          name: "technicianId",
          label: "Technician",
          type: "select",
          required: true,
          options: [
            { value: "unassigned", label: "Unassigned" },
            ...options.map((person) => ({
              value: String(person.id),
              label: nameOf(person),
            })),
          ],
          encode: (value) => (value === "unassigned" ? null : Number(value)),
        },
      ]}
    />
  );
}

type TaskAction = Omit<RecordRowAction, "render"> & {
  render: (dialog?: RowActionDialog) => ReactNode;
};

export function maintenanceTaskActions(
  task: Task,
  staff: Staff[],
  operator: boolean,
  onSaved?: () => void,
): TaskAction[] {
  if (!isOpenTask(task)) return [];

  const actions: TaskAction[] = [];
  const lost = task.asset.status === "LOST";
  const canExecute = task.canExecute && !lost;
  const endpoint = `/maintenance-tasks/${task.id}`;
  if (operator) {
    if (!lost)
      actions.push({
        label: task.technician ? "Reassign Technician" : "Assign Technician",
        icon: UserRoundCog,
        render: (dialog) => (
          <TechnicianAssignment
            task={task}
            staff={staff}
            secondary={canExecute}
            onSaved={onSaved}
            dialog={dialog}
          />
        ),
      });
    actions.push({
      label: "Cancel Task",
      icon: CircleX,
      variant: "destructive",
      render: (dialog) => (
        <ConfirmRecordAction
          variant="destructive"
          label="Cancel Task"
          description={
            task.maintenanceType === "CORRECTIVE"
              ? "Cancelling this repair keeps the asset under repair. You can schedule follow-up work or retire the asset once all open work is closed."
              : "Cancel this preventive maintenance task?"
          }
          method="PATCH"
          endpoint={endpoint}
          body={{ status: "CANCELLED" }}
          control={dialog?.control}
          restoreFocus={dialog?.restoreFocus}
          onSaved={onSaved}
          successMessage={`Maintenance task MNT-${task.id} cancelled`}
        />
      ),
    });
  }
  if (canExecute && task.status === "PENDING")
    actions.push({
      label: "Start Task",
      icon: Play,
      render: (dialog) => (
        <ConfirmRecordAction
          variant="default"
          label="Start Task"
          description="Start work on this asset."
          method="PATCH"
          endpoint={endpoint}
          body={{ status: "IN_PROGRESS" }}
          control={dialog?.control}
          restoreFocus={dialog?.restoreFocus}
          onSaved={onSaved}
          successMessage={`Maintenance task MNT-${task.id} started`}
        />
      ),
    });
  if (canExecute && task.status === "IN_PROGRESS")
    actions.push({
      label: "Complete Task",
      icon: ClipboardCheck,
      render: (dialog) => (
        <RecordAction
          compact
          responsive
          label="Complete Task"
          submitVariant="default"
          cancelButton
          endpoint={endpoint}
          method="PATCH"
          description="Record the condition after the work. Damaged or non-functional assets stay under repair."
          trigger={dialog ? null : undefined}
          control={dialog?.control}
          onCloseAutoFocus={dialog?.onCloseAutoFocus}
          onSaved={onSaved}
          successMessage={`Maintenance task MNT-${task.id} completed`}
          body={{ status: "COMPLETED" }}
          initial={{ cost: String(task.cost) }}
          fields={[
            cost,
            note("completionNotes", "Completion Notes", 3),
            choice("resultingCondition", "Resulting Condition", [
              ...assetConditions,
            ]),
          ]}
        />
      ),
    });
  return actions;
}

export function TaskDetails({
  task,
  staff,
  operator,
  close,
  restoreFocus,
}: {
  task?: Task;
  staff: Staff[];
  operator: boolean;
  close: () => void;
  restoreFocus: () => void;
}) {
  const openTask = task && isOpenTask(task);
  const lost = task?.asset.status === "LOST";
  const actions = task
    ? maintenanceTaskActions(task, staff, operator, close)
    : [];
  return (
    <Sheet
      open={Boolean(task)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close maintenance task details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle>Maintenance Task Details</SheetTitle>
          <SheetDescription className="dash-mono">
            {task ? `MNT-${task.id}` : "Maintenance record"}
          </SheetDescription>
        </SheetHeader>
        {task && (
          <SheetBody className="@container/task-details">
            <DetailSection
              title="Asset and Task"
              fieldsClassName="@sm/task-details:grid-cols-2"
              fields={[
                {
                  label: "Asset Tag & Model",
                  value: operator ? (
                    <DetailLink
                      className="text-primary hover:underline"
                      to={`/inventory/${task.assetId}`}
                    >
                      {modelOf(task.asset)} · {task.asset.assetTag}
                    </DetailLink>
                  ) : (
                    `${modelOf(task.asset)} · ${task.asset.assetTag}`
                  ),
                },
                {
                  label: "Asset Status & Condition",
                  value: `${formatStatus(task.asset.status)} · ${formatStatus(task.asset.condition)}`,
                },
                {
                  label: "Maintenance Type",
                  value: formatStatus(task.maintenanceType),
                },
                {
                  label: "Status",
                  value: <WorkflowStatus status={task.status} />,
                },
                {
                  label: "Assigned Technician",
                  value: <UserProfileLink person={task.technician} />,
                },
                {
                  label: "Assigned By",
                  value: <UserProfileLink person={task.assignedBy} />,
                },
                { label: "Cost", value: dollars(task.cost) },
                { label: "Started Date", value: stamp(task.startedAt) },
                { label: "Completed Date", value: stamp(task.completedAt) },
                {
                  label: "Description",
                  value: task.description,
                  fullWidth: true,
                },
                {
                  label: "Completion Notes",
                  value: task.completionNotes,
                  fullWidth: true,
                },
                {
                  label: "Related Damage / Loss Report",
                  value: task.damageReport
                    ? `DHR-${task.damageReport.id} · ${task.damageReport.description}`
                    : "-",
                  fullWidth: true,
                },
              ]}
            />
            {openTask && lost && (
              <p className="text-sm text-muted-foreground">
                Maintenance is paused while this asset is marked lost.
              </p>
            )}
          </SheetBody>
        )}
        {actions.length > 0 && (
          <SheetFooter>
            {actions.map((action) => (
              <Fragment key={action.label}>{action.render()}</Fragment>
            ))}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
