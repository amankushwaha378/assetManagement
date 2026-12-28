import { Fragment } from "react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatStatus, stamp } from "@/lib/record-format";
import { DetailSection } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { modelOf, WorkflowStatus } from "@/shared/workflow-ui";
import { isOpenTask, type Staff, type Task } from "../lib/maintenance.types";
import { maintenanceTaskActions } from "./task-actions";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const dollars = (cost: string | number) => money.format(Number(cost));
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
