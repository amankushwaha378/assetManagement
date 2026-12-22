import { CircleAlert, ClipboardCheck, Inbox, LockKeyhole } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, type ActionButtonVariant } from "@/components/ui/button";
import { errorMessage } from "@/lib/api";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-10 text-center">
      <Inbox className="size-5 text-muted-foreground" />
      <h2 className="font-semibold">{title}</h2>
      {description && (
        <p className="text-sm text-muted-foreground">{description}</p>
      )}
      {action}
    </div>
  );
}

export function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <Alert variant="destructive">
      <CircleAlert />
      <AlertTitle>Unable to load</AlertTitle>
      <AlertDescription>
        {message}
        {retry && (
          <Button type="button" size="sm" variant="outline" onClick={retry}>
            Try again
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

export function AccessDenied() {
  return (
    <Alert>
      <LockKeyhole />
      <AlertTitle>Access denied</AlertTitle>
      <AlertDescription>
        Your current role does not have access to this view.
      </AlertDescription>
    </Alert>
  );
}

interface ConfirmActionProps {
  trigger?: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
  cancelLabel?: string;
  variant?: ActionButtonVariant;
  control?: { open: boolean; onOpenChange: (open: boolean) => void };
  restoreFocus?: () => void;
}

const confirmMedia: Partial<Record<ActionButtonVariant, string>> = {
  destructive: "bg-[var(--danger-surface)] text-[var(--danger-text)]",
  success: "bg-[var(--positive-surface)] text-[var(--positive-text)]",
  warning: "bg-[var(--warning-surface)] text-[var(--warning-text)]",
};

export function ConfirmAction({
  trigger,
  title,
  description,
  confirmLabel,
  onConfirm,
  cancelLabel = "Cancel",
  variant = "default",
  control,
  restoreFocus,
}: ConfirmActionProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string>();
  const open = control?.open ?? internalOpen;
  const setOpen = control?.onOpenChange ?? setInternalOpen;
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        setFailure(undefined);
      }}
    >
      {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
      <AlertDialogContent
        onCloseAutoFocus={
          restoreFocus &&
          ((event) => {
            event.preventDefault();
            restoreFocus();
          })
        }
      >
        <AlertDialogHeader>
          <AlertDialogMedia className={confirmMedia[variant]}>
            {variant === "destructive" || variant === "warning" ? (
              <CircleAlert aria-hidden />
            ) : (
              <ClipboardCheck aria-hidden />
            )}
          </AlertDialogMedia>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {failure && (
          <p role="alert" className="text-sm text-destructive">
            {failure}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {cancelLabel}
          </AlertDialogCancel>
          <AlertDialogAction
            variant={variant}
            disabled={pending}
            onClick={async (event) => {
              event.preventDefault();
              setPending(true);
              setFailure(undefined);
              try {
                await onConfirm();
                setOpen(false);
              } catch (error) {
                setFailure(errorMessage(error));
              } finally {
                setPending(false);
              }
            }}
          >
            {pending ? "Working…" : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ConfirmSignOut(
  props: Pick<
    ConfirmActionProps,
    "trigger" | "onConfirm" | "control" | "restoreFocus"
  >,
) {
  return (
    <ConfirmAction
      {...props}
      title="Sign out of AssetFlow?"
      description="You’ll need to sign in again to continue."
      confirmLabel="Sign out"
    />
  );
}
