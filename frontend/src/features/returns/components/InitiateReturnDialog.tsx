import { zodResolver } from "@hookform/resolvers/zod";
import { Info, RotateCcw } from "lucide-react";
import { useState } from "react";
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
import { nameOf } from "@/lib/record-format";
import { useInitiateReturn, useReturnAssignments } from "../hooks/useReturns";
import { isOpen } from "../lib/return-status";
import { returnIntakeSchema, returnReasons, type ReturnIntakeValues } from "../lib/returns.schema";
import type { ReturnRow } from "../lib/returns.types";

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
