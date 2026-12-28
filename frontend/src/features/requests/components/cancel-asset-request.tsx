import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
import { DialogForm } from "@/components/forms/dialog-form";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { errorMessage } from "@/lib/api";
import type { RowActionDialog } from "@/shared/record-row-menu";
import { useCancelRequest } from "../hooks/useRequests";
import { requestCode } from "../lib/requests.format";
import { cancellationSchema } from "../lib/requests.schema";

export function CancelAssetRequest({ id, onSaved, dialog }: {
  id: number;
  onSaved?: () => void;
  dialog?: RowActionDialog;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = dialog?.control.open ?? internalOpen;
  const setOpen = dialog?.control.onOpenChange ?? setInternalOpen;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!dialog && (
        <DialogTrigger asChild>
          <Button size="sm" variant="destructive">Cancel Request</Button>
        </DialogTrigger>
      )}
      <DialogContent className="responsive-workflow-dialog" onCloseAutoFocus={dialog?.onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>Cancel Asset Request</DialogTitle>
          <DialogDescription>
            Enter a reason for cancelling {requestCode(id)}. This request cannot be reopened after cancellation.
          </DialogDescription>
        </DialogHeader>
        <CancellationForm id={id} close={() => setOpen(false)} onSaved={onSaved} />
      </DialogContent>
    </Dialog>
  );
}

function CancellationForm({ id, close, onSaved }: {
  id: number;
  close: () => void;
  onSaved?: () => void;
}) {
  const mutation = useCancelRequest();
  const form = useForm({ resolver: zodResolver(cancellationSchema), defaultValues: { reason: "" } });
  const pending = form.formState.isSubmitting;
  return (
    <DialogForm noValidate className="grid gap-4" onSubmit={form.handleSubmit(async ({ reason }) => {
      const result = await mutation.mutateAsync({ id, reason }).catch(() => undefined);
      if (!result) return;
      toast.success(`${requestCode(id)} cancelled`);
      close();
      onSaved?.();
    })}>
      <div className="grid gap-4">
        <div className="grid min-w-0 gap-2">
          <FormField control={form.control} name="reason" label="Cancellation Reason" type="textarea" required disabled={pending} />
        </div>
      </div>
      {mutation.isError && <ErrorState message={errorMessage(mutation.error)} />}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={close}>Cancel</Button>
        <SubmitButton pending={pending} variant="destructive">Confirm Cancellation</SubmitButton>
      </DialogFooter>
    </DialogForm>
  );
}
