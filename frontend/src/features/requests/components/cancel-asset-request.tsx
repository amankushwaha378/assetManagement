import { Button } from "@/components/ui/button";
import { RecordAction, type ActionField } from "@/shared/record-action";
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

export function CancelAssetRequest({ id, onSaved }: { id: number; onSaved: () => void }) {
  return (
    <RecordAction
      label="Cancel Asset Request"
      description={`Enter a reason for cancelling ${requestCode(id)}. This request cannot be reopened after cancellation.`}
      endpoint={`/requests/${id}/cancel`}
      fields={cancellationFields}
      trigger={<Button size="sm" variant="destructive">Cancel Request</Button>}
      submitLabel="Confirm Cancellation"
      submitVariant="destructive"
      cancelButton
      responsive
      successMessage={`${requestCode(id)} cancelled`}
      onSaved={onSaved}
    />
  );
}
