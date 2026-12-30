import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { Staff, Task } from "../../../lib/maintenance.types";
import { maintenanceTaskActions } from "../row-actions";
import { TaskSheetActions } from "./actions";
import { TaskDetails } from "./details";

export function TaskSheet({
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
  const actions = task ? maintenanceTaskActions(task, staff, operator, close) : [];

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
            <TaskDetails task={task} operator={operator} />
          </SheetBody>
        )}
        {actions.length > 0 && (
          <SheetFooter>
            <TaskSheetActions actions={actions} />
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
