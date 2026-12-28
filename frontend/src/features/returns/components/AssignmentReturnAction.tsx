import { zodResolver } from "@hookform/resolvers/zod";
import { RotateCcw } from "lucide-react";
import { useState, type ReactElement } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
import { DialogForm } from "@/components/forms/dialog-form";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { errorMessage } from "@/lib/api";
import { useInitiateReturn } from "../hooks/useReturns";
import { assignmentReturnSchema, type AssignmentReturnValues } from "../lib/returns.schema";

export function AssignmentReturnAction({
  assignmentId,
  assetTag,
  trigger,
  control,
  onCloseAutoFocus,
  onSaved,
}: {
  assignmentId: number;
  assetTag?: string;
  trigger?: ReactElement | null;
  control?: { open: boolean; onOpenChange: (open: boolean) => void };
  onCloseAutoFocus?: (event: Event) => void;
  onSaved?: () => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = control?.open ?? internalOpen;
  const setOpen = control?.onOpenChange ?? setInternalOpen;
  const selfService = assetTag !== undefined;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger !== null && (
        <DialogTrigger asChild>
          {trigger ?? (selfService ? (
            <Button variant="outline" size="sm">Request Return</Button>
          ) : (
            <Button>
              <RotateCcw data-icon="inline-start" />
              Initiate Return
            </Button>
          ))}
        </DialogTrigger>
      )}
      <DialogContent
        className={selfService ? undefined : "responsive-workflow-dialog"}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle>{selfService ? "Request Return" : "Initiate Asset Return"}</DialogTitle>
          <DialogDescription>
            {selfService
              ? `Request the return of ${assetTag} for inspection.`
              : "The asset stays assigned until the return is completed."}
          </DialogDescription>
        </DialogHeader>
        <AssignmentReturnForm
          assignmentId={assignmentId}
          assetTag={assetTag}
          onCancel={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            onSaved?.();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function AssignmentReturnForm({
  assignmentId,
  assetTag,
  onCancel,
  onSaved,
}: {
  assignmentId: number;
  assetTag?: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const selfService = assetTag !== undefined;
  const reasonLabel = selfService ? "Reason for Return" : "Return Reason";
  const dateLabel = selfService ? "Expected Return Date (Optional)" : "Expected Return Date";
  const mutation = useInitiateReturn();
  const form = useForm<AssignmentReturnValues>({
    resolver: zodResolver(assignmentReturnSchema(reasonLabel, dateLabel)),
    defaultValues: { reason: "", expectedReturnDate: "" },
  });
  const pending = form.formState.isSubmitting;
  return (
    <DialogForm
      noValidate
      className="grid gap-4"
      onSubmit={form.handleSubmit(async (values) => {
        try {
          await mutation.mutateAsync({ assignmentId, ...values });
        } catch {
          return;
        }
        toast.success(selfService ? `Return requested for ${assetTag}` : "Return initiated");
        onSaved();
      })}
    >
      <div className="grid gap-4">
        <FormField
          control={form.control}
          name="reason"
          label={reasonLabel}
          type="textarea"
          required
          wrapSelectLabel={!selfService}
          disabled={pending}
        />
        <FormField
          control={form.control}
          name="expectedReturnDate"
          label={dateLabel}
          type="date"
          todayLimit="min"
          wrapSelectLabel={!selfService}
          disabled={pending}
        />
      </div>
      {mutation.isError && <ErrorState message={errorMessage(mutation.error)} />}
      <DialogFooter>
        <Button variant="outline" type="button" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <SubmitButton pending={pending}>
          {selfService ? "Submit Return Request" : "Initiate Return"}
        </SubmitButton>
      </DialogFooter>
    </DialogForm>
  );
}
