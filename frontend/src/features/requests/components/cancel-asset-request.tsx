import { Button } from "@/components/ui/button";
import { RecordAction, type ActionField } from "@/shared/record-action";
import type { RowActionDialog } from "@/shared/record-row-menu";
import { requestCode } from "../requests";

const cancellationFields: ActionField[] = [
  {
    name: "reason",
    label: "Cancellation Reason",
    type: "textarea",
    required: true,
    maxLength: 1000,
  },
];

export function CancelAssetRequest({
  id,
  onSaved,
  dialog,
}: {
  id: number;
  onSaved?: () => void;
  dialog?: RowActionDialog;
}) {
  return (
    <RecordAction
      label="Cancel Asset Request"
      description={`Enter a reason for cancelling ${requestCode(id)}. This request cannot be reopened after cancellation.`}
      endpoint={`/requests/${id}/cancel`}
      fields={cancellationFields}
      trigger={
        dialog ? null : (
          <Button size="sm" variant="destructive">
            Cancel Request
          </Button>
        )
      }
      control={dialog?.control}
      onCloseAutoFocus={dialog?.onCloseAutoFocus}
      submitLabel="Confirm Cancellation"
      submitVariant="destructive"
      cancelButton
      responsive
      successMessage={`${requestCode(id)} cancelled`}
      onSaved={onSaved}
    />
  );
}
