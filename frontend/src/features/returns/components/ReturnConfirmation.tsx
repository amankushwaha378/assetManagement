import { toast } from "sonner";
import { ConfirmAction } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { useReturnConfirmation } from "../hooks/useReturns";
import { returnCode } from "../lib/return-status";
import type { ReturnConfirmationAction } from "../lib/returns.types";

const confirmations = {
  receive: {
    label: "Confirm Physical Receipt",
    variant: "default",
    description:
      "Confirm that the hardware has arrived and is ready for inspection.",
    successMessage: (id: number) =>
      `Physical receipt confirmed for ${returnCode(id)}`,
  },
  cancel: {
    label: "Cancel Return",
    variant: "destructive",
    description:
      "Cancel this return intake? The employee will retain custody of the asset.",
    successMessage: (id: number) => `Return ${returnCode(id)} cancelled`,
  },
  complete: {
    label: "Complete Return",
    variant: "default",
    description:
      "Close the current assignment and route the asset using the saved inspection?",
    successMessage: (id: number) => `Return ${returnCode(id)} completed`,
  },
} as const;

export function ReturnConfirmation({
  id,
  action,
  onSaved,
  control,
  restoreFocus,
}: {
  id: number;
  action: ReturnConfirmationAction;
  onSaved?: () => void;
  control?: { open: boolean; onOpenChange: (open: boolean) => void };
  restoreFocus?: () => void;
}) {
  const { label, variant, description, successMessage } = confirmations[action];
  const mutation = useReturnConfirmation(action);
  return (
    <ConfirmAction
      trigger={
        control ? undefined : (
          <Button variant={variant} size="sm" disabled={mutation.isPending}>
            {label}
          </Button>
        )
      }
      title={label}
      confirmLabel={label}
      variant={variant}
      description={description}
      control={control}
      restoreFocus={restoreFocus}
      onConfirm={async () => {
        await mutation.mutateAsync(id);
        toast.success(successMessage(id));
        onSaved?.();
      }}
    />
  );
}
