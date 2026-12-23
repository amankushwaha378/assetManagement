import type { ComponentProps } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RecordAction } from "@/shared/record-action";

export function AssignmentReturnAction({
  assignmentId,
  trigger = (
    <Button>
      <RotateCcw data-icon="inline-start" />
      Initiate Return
    </Button>
  ),
  ...action
}: Pick<
  ComponentProps<typeof RecordAction>,
  "trigger" | "control" | "onCloseAutoFocus" | "onSaved"
> & {
  assignmentId: number;
}) {
  return (
    <RecordAction
      {...action}
      trigger={trigger}
      responsive
      label="Initiate Asset Return"
      submitLabel="Initiate Return"
      description="The asset stays assigned until the return is completed."
      endpoint="/returns"
      body={{ assignmentId }}
      cancelButton
      successMessage="Return initiated"
      fields={[
        {
          name: "reason",
          label: "Return Reason",
          type: "textarea",
          required: true,
          minLength: 3,
          maxLength: 500,
        },
        {
          name: "expectedReturnDate",
          label: "Expected Return Date",
          type: "date",
          todayLimit: "min",
        },
      ]}
    />
  );
}
