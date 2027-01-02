import { zodResolver } from "@hookform/resolvers/zod";
import { Info, RotateCcw } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { useInitiateReturn, useReturnAssignments, useReturnDetail } from "@/hooks/useReturns";
import { errorMessage } from "@/lib/api";
import { nameOf } from "@/lib/record-format";
import type { User } from "@/shared/auth/lib/auth.types";
import { isOpen, returnCode } from "../lib/return-status";
import {
  assignmentReturnSchema,
  returnIntakeSchema,
  returnReasons,
  type AssignmentReturnValues,
  type ReturnIntakeValues,
} from "../lib/returns.schema";
import type { ReturnRow } from "../lib/returns.types";
import { InspectionFields } from "./sheet/components/inspection";

export function InitiateReturnDialog({
  rows,
  ready,
}: {
  rows: ReturnRow[];
  ready: boolean;
}) {
  const [open, setOpen] = useState(false);
  const assignments = useReturnAssignments(open);
  const mutation = useInitiateReturn();
  const form = useForm<ReturnIntakeValues>({
    resolver: zodResolver(returnIntakeSchema),
    defaultValues: { assignmentId: "", expectedReturnDate: "" },
  });
  const openAssignments = new Set(
    rows
      .filter(({ status }) => isOpen(status))
      .map(({ assignmentId }) => assignmentId),
  );
  const eligible = (assignments.data ?? []).filter(
    ({ id }) => !openAssignments.has(id),
  );

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) {
      form.reset();
      mutation.reset();
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button disabled={!ready}>
          <RotateCcw data-icon="inline-start" />
          Initiate Return
        </Button>
      </DialogTrigger>
      <DialogContent className="responsive-workflow-dialog max-w-[30rem]">
        <DialogHeader>
          <DialogTitle>Initiate Asset Return</DialogTitle>
          <DialogDescription>
            Create an intake return record for an active assignment.
          </DialogDescription>
        </DialogHeader>
        <DialogForm
          className="grid gap-4"
          onSubmit={form.handleSubmit((values) =>
            mutation.mutate(values, {
              onSuccess: () => {
                toast.success("Return initiated");
                changeOpen(false);
              },
            }),
          )}
        >
          <FormField
            control={form.control}
            name="assignmentId"
            label="Active Assignment"
            type="select"
            required
            wrapSelectLabel
            disabled={!eligible.length || mutation.isPending}
            options={eligible.map((row) => ({
              value: String(row.id),
              label: `ASG-${row.id} · ${row.assetTag} · ${row.modelName} · ${nameOf(row.assignedTo)}`,
            }))}
          />
          <p className="text-xs text-muted-foreground">
            {assignments.isPending
              ? "Loading active assignments…"
              : assignments.isSuccess && !eligible.length
                ? "No active assignments are eligible for return."
                : "Only active assignments without an open return are eligible."}
          </p>
          {assignments.isError && (
            <ErrorState
              message={errorMessage(assignments.error)}
              retry={() => void assignments.refetch()}
            />
          )}
          <FormField
            control={form.control}
            name="reason"
            label="Return Reason"
            type="select"
            required
            wrapSelectLabel
            options={returnReasons.map((reason) => ({
              value: reason,
              label: reason,
            }))}
            disabled={mutation.isPending}
          />
          <FormField
            control={form.control}
            name="expectedReturnDate"
            label="Expected Return Date"
            type="date"
            todayLimit="min"
            required
            disabled={mutation.isPending}
          />
          <p className="flex gap-2 rounded-sm border bg-[var(--info-surface)] p-2.5 text-xs text-[var(--info-text)]">
            <Info className="size-4 shrink-0" aria-hidden="true" />
            The asset stays in its current assignment until an Asset Manager
            confirms receipt, inspects it, and completes the return.
          </p>
          {mutation.isError && (
            <ErrorState message={errorMessage(mutation.error)} />
          )}
          <DialogFooter>
            <Button
              variant="outline"
              type="button"
              onClick={() => changeOpen(false)}
            >
              Cancel
            </Button>
            {eligible.length ? (
              <SubmitButton pending={mutation.isPending}>
                Create Return
              </SubmitButton>
            ) : (
              <Button type="submit" disabled>
                Create Return
              </Button>
            )}
          </DialogFooter>
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}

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

export function ReturnInspectionDialog({
  id,
  user,
  close,
  restoreFocus,
}: {
  id: number;
  user: User;
  close: () => void;
  restoreFocus: () => void;
}) {
  const query = useReturnDetail(id);
  const record = query.data;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        className="responsive-workflow-dialog max-w-[36rem]"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Return Inspection</DialogTitle>
          <DialogDescription>{returnCode(id)}</DialogDescription>
        </DialogHeader>
        {query.isPending && <Skeleton className="h-40" />}
        {query.isError && (
          <ErrorState
            message={errorMessage(query.error)}
            retry={() => void query.refetch()}
          />
        )}
        {query.isSuccess &&
          record &&
          (record.status === "RECEIVED" || record.status === "INSPECTED" ? (
            <InspectionFields
              record={record}
              user={user}
              closeInspectionDialog={close}
              editInspectionOnOpen
            />
          ) : (
            <p role="status" className="text-sm text-muted-foreground">
              This return is no longer open for inspection.
            </p>
          ))}
      </DialogContent>
    </Dialog>
  );
}
