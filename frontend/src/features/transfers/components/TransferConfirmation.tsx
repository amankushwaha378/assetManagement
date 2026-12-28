import { toast } from "sonner";
import { ConfirmAction } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import type { RowActionDialog } from "@/shared/record-row-menu";
import { useTransferConfirmation } from "../hooks/useTransfers";
import type { Transfer, TransferAction } from "../lib/transfers.types";

export function TransferConfirmation({
  transfer,
  action,
  dialog,
  onSaved,
}: {
  transfer: Transfer;
  action: TransferAction;
  dialog?: RowActionDialog;
  onSaved?: () => void;
}) {
  const mutation = useTransferConfirmation(action);
  const cancelling = action === "cancel";
  const label = cancelling ? "Cancel Transfer" : "Confirm Receipt";
  const variant = cancelling ? "destructive" : "default";

  return (
    <ConfirmAction
      trigger={
        dialog ? undefined : (
          <Button variant={variant} size="sm" disabled={mutation.isPending}>
            {label}
          </Button>
        )
      }
      title={label}
      confirmLabel={label}
      variant={variant}
      description={
        cancelling
          ? "Cancel this pending movement and leave the asset at its source?"
          : "Confirm that the destination department received the asset."
      }
      control={dialog?.control}
      restoreFocus={dialog?.restoreFocus}
      onConfirm={async () => {
        await mutation.mutateAsync(transfer.id);
        toast.success(
          cancelling
            ? `Transfer TRF-${transfer.id} cancelled`
            : `Transfer TRF-${transfer.id} received by ${transfer.toDepartment.name}`,
        );
        onSaved?.();
      }}
    />
  );
}
