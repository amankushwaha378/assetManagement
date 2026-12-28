import { toast } from "sonner";
import { ConfirmAction } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import type { RowActionDialog } from "@/shared/record-row-menu";
import { useUpdateMaintenanceTask } from "../hooks/useMaintenance";
import type { Task } from "../lib/maintenance.types";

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
