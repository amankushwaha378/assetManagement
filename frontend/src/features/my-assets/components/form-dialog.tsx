import { toast } from "sonner";
import { ConfirmAction } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { ReportIncident } from "@/features/maintenance/damage-loss/components/form-dialog";
import { AssignmentReturnAction } from "@/features/returns/components/form-dialog";
import { useConfirmAssignmentReceipt } from "@/hooks/useAssignments";
import type { RowActionDialog } from "@/shared/record-row-menu";

export function ConfirmAssetReceipt({
  id,
  assetTag,
  onSaved,
  dialog,
}: {
  id: number;
  assetTag: string;
  onSaved?: () => void;
  dialog?: RowActionDialog;
}) {
  const mutation = useConfirmAssignmentReceipt();
  return (
    <ConfirmAction
      title="Confirm Receipt"
      confirmLabel="Confirm Receipt"
      trigger={dialog ? undefined : (
        <Button size="sm" disabled={mutation.isPending}>Confirm Receipt</Button>
      )}
      control={dialog?.control}
      restoreFocus={dialog?.restoreFocus}
      description={`Confirm you have physically received ${assetTag}. This records the receipt on your assignment.`}
      onConfirm={async () => {
        await mutation.mutateAsync(id);
        toast.success(`Receipt confirmed for ${assetTag}`);
        onSaved?.();
      }}
    />
  );
}

export function RequestAssetReturn({
  id,
  assetTag,
  onSaved,
  dialog,
}: {
  id: number;
  assetTag: string;
  onSaved?: () => void;
  dialog?: RowActionDialog;
}) {
  return (
    <AssignmentReturnAction
      assignmentId={id}
      assetTag={assetTag}
      trigger={dialog ? null : undefined}
      control={dialog?.control}
      onCloseAutoFocus={dialog?.onCloseAutoFocus}
      onSaved={onSaved}
    />
  );
}

export function ReportAssetIncident({
  assetId,
  assetTag,
  onSaved,
  dialog,
}: {
  assetId: number;
  assetTag: string;
  onSaved?: () => void;
  dialog?: RowActionDialog;
}) {
  return (
    <ReportIncident
      compact
      label="Report Damage or Loss"
      trigger={dialog ? null : undefined}
      control={dialog?.control}
      onCloseAutoFocus={dialog?.onCloseAutoFocus}
      onSaved={onSaved}
      successMessage={`Incident reported for ${assetTag}`}
      description={`Record an incident for ${assetTag}.`}
      assetId={assetId}
    />
  );
}
