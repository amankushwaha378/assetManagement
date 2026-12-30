import type { ReactNode } from "react";
import { CircleX, ClipboardCheck, Play, UserRoundCog } from "lucide-react";
import { RecordRowMenu, type RecordRowAction, type RowActionDialog } from "@/shared/record-row-menu";
import { isOpenTask, type Staff, type Task } from "../../lib/maintenance.types";
import { CompleteTask, TaskConfirmation, TechnicianAssignment } from "./form-dialog";

export function TaskRowActions({ task, staff, operator }: {
  task: Task;
  staff: Staff[];
  operator: boolean;
}) {
  const code = "MNT-" + task.id;
  return (
    <RecordRowMenu
      recordCode={code}
      detailButtonId={"maintenance-detail-" + code}
      actions={[
        ...maintenanceTaskActions(task, staff, operator),
        ...(task.status === "PENDING" && task.canExecute && task.asset.status !== "LOST"
          ? [{
              label: "Complete Task",
              icon: ClipboardCheck,
              unavailableReason: "Start the task before completing it.",
            }]
          : []),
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
        <TaskConfirmation task={task} action="cancel" dialog={dialog} onSaved={onSaved} />
      ),
    });
  }
  if (canExecute && task.status === "PENDING")
    actions.push({
      label: "Start Task",
      icon: Play,
      render: (dialog) => (
        <TaskConfirmation task={task} action="start" dialog={dialog} onSaved={onSaved} />
      ),
    });
  if (canExecute && task.status === "IN_PROGRESS")
    actions.push({
      label: "Complete Task",
      icon: ClipboardCheck,
      render: (dialog) => (
        <CompleteTask task={task} dialog={dialog} onSaved={onSaved} />
      ),
    });
  return actions;
}
