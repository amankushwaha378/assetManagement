import { DialogForm } from "@/components/forms/dialog-form";
import { useState } from "react";
import { ArrowLeftRight, Info } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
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
import { DetailSection } from "@/shared/asset-ui";
import type { RowActionDialog } from "@/shared/record-row-menu";
import { ConfirmAction, ErrorState } from "@/components/common/feedback";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { errorMessage } from "@/lib/api";
import { useCreateTransfer, useTransferConfirmation, useTransferOptions } from "@/hooks/useTransfers";
import { transferSchema, type CreateTransferValues } from "../lib/transfers.schema";
import type { Transfer, TransferAction } from "../lib/transfers.types";

export function CreateTransferDialog({ transfers }: { transfers: Transfer[] }) {
  const [open, setOpen] = useState(false);
  const { available, departments } = useTransferOptions(open);
  const mutation = useCreateTransfer();
  const form = useForm<CreateTransferValues>({
    resolver: zodResolver(transferSchema),
    defaultValues: { assetId: "", toDepartmentId: "", transferReason: "" },
  });
  const assetId = useWatch({ control: form.control, name: "assetId" });
  const pending = new Set(
    transfers
      .filter((row) => row.status === "PENDING")
      .map((row) => row.assetId),
  );
  const eligible = (available.data ?? []).filter(
    (asset) => asset.department && !asset.assignedTo && !pending.has(asset.id),
  );
  const selected = eligible.find((asset) => String(asset.id) === assetId);
  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) {
      form.reset();
      mutation.reset();
    }
  }
  const lookups = [available, departments];
  const failure = lookups.find((entry) => entry.isError)?.error;
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button>
          <ArrowLeftRight data-icon="inline-start" />
          Create Transfer
        </Button>
      </DialogTrigger>
      <DialogContent className="responsive-workflow-dialog max-w-[34rem]">
        <DialogHeader>
          <DialogTitle>Create Inventory Transfer</DialogTitle>
          <DialogDescription>
            Move an unassigned, available asset to another department.
          </DialogDescription>
        </DialogHeader>
        <DialogForm
          className="@container/transfer-form grid min-w-0 gap-4"
          onSubmit={form.handleSubmit((values) =>
            mutation.mutate(values, {
              onSuccess: () => {
                toast.success("Transfer initiated");
                changeOpen(false);
              },
            }),
          )}
        >
          {failure && (
            <ErrorState
              message={errorMessage(failure)}
              retry={() => lookups.forEach((entry) => void entry.refetch())}
            />
          )}
          <FormField
            control={form.control}
            name="assetId"
            label="Available Unassigned Asset"
            type="select"
            required
            wrapSelectLabel
            options={eligible.map((asset) => ({
              value: String(asset.id),
              label: asset.displayName,
            }))}
            onSelect={() => form.resetField("toDepartmentId")}
          />
          <p className="text-xs text-muted-foreground">
            Only available pool assets without a pending transfer are
            selectable.
          </p>
          {selected && (
            <DetailSection
              title="Current Department"
              fields={[{ label: "Department", value: selected.department }]}
            />
          )}
          <FormField
            control={form.control}
            name="toDepartmentId"
            label="Destination Department"
            type="select"
            required
            wrapSelectLabel
            disabled={!selected || !departments.isSuccess}
            options={(departments.data ?? [])
              .filter(({ name }) => name !== selected?.department)
              .map(({ id, name }) => ({ value: String(id), label: name }))}
          />
          <FormField
            control={form.control}
            name="transferReason"
            label="Transfer Reason"
            type="textarea"
            required
          />
          <p className="flex gap-2 rounded-sm border bg-[var(--info-surface)] p-2.5 text-xs text-[var(--info-text)]">
            <Info className="size-4 shrink-0" aria-hidden="true" />
            The asset’s department updates when the receiving department
            confirms receipt.
          </p>
          {mutation.isError && (
            <ErrorState message={errorMessage(mutation.error)} />
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => changeOpen(false)}
            >
              Cancel
            </Button>
            <SubmitButton pending={mutation.isPending}>
              Initiate Transfer
            </SubmitButton>
          </DialogFooter>
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}

export function TransferConfirmation({
  transfer,
  action,
  dialog,
  onSaved,
}: {
  transfer: Transfer;
  action: TransferAction;
  dialog?: RowActionDialog;
  onSaved?: () => void;
}) {
  const mutation = useTransferConfirmation(action);
  const cancelling = action === "cancel";
  const label = cancelling ? "Cancel Transfer" : "Confirm Receipt";
  const variant = cancelling ? "destructive" : "default";

  return (
    <ConfirmAction
      trigger={
        dialog ? undefined : (
          <Button variant={variant} size="sm" disabled={mutation.isPending}>
            {label}
          </Button>
        )
      }
      title={label}
      confirmLabel={label}
      variant={variant}
      description={
        cancelling
          ? "Cancel this pending movement and leave the asset at its source?"
          : "Confirm that the destination department received the asset."
      }
      control={dialog?.control}
      restoreFocus={dialog?.restoreFocus}
      onConfirm={async () => {
        await mutation.mutateAsync(transfer.id);
        toast.success(
          cancelling
            ? `Transfer TRF-${transfer.id} cancelled`
            : `Transfer TRF-${transfer.id} received by ${transfer.toDepartment.name}`,
        );
        onSaved?.();
      }}
    />
  );
}
