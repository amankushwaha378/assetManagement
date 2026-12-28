import { useState, type FormEventHandler, type ReactElement, type ReactNode } from "react";
import { ErrorState } from "@/components/common/feedback";
import { DialogForm } from "@/components/forms/dialog-form";
import { SubmitButton } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { errorMessage } from "@/lib/api";

export interface MaintenanceDialogProps {
  label: string;
  description?: string;
  compact?: boolean;
  responsive?: boolean;
  trigger?: ReactElement | null;
  control?: { open: boolean; onOpenChange: (open: boolean) => void };
  onCloseAutoFocus?: (event: Event) => void;
  onSaved?: () => void;
}

export function MaintenanceDialog({
  label, description = "Enter the record details.", compact, responsive,
  trigger, control, onCloseAutoFocus, onSaved, children,
}: MaintenanceDialogProps & {
  children: (close: () => void, saved: () => void) => ReactNode;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = control?.open ?? internalOpen;
  const setOpen = control?.onOpenChange ?? setInternalOpen;
  const close = () => setOpen(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger !== null && (
        <DialogTrigger asChild>
          {trigger ?? <Button size={compact ? "sm" : "default"}>{label}</Button>}
        </DialogTrigger>
      )}
      <DialogContent
        className={responsive ? "responsive-workflow-dialog" : undefined}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children(close, () => {
          close();
          onSaved?.();
        })}
      </DialogContent>
    </Dialog>
  );
}

export function MaintenanceForm({
  children, label, pending, error, onSubmit, onCancel,
}: {
  children: ReactNode;
  label: string;
  pending: boolean;
  error: Error | null;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
}) {
  return (
    <DialogForm noValidate className="grid gap-4" onSubmit={onSubmit}>
      <div className="grid gap-4">{children}</div>
      {error && <ErrorState message={errorMessage(error)} />}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>Cancel</Button>
        <SubmitButton pending={pending}>{label}</SubmitButton>
      </DialogFooter>
    </DialogForm>
  );
}
