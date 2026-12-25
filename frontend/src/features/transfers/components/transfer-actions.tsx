import { DialogForm } from "@/components/forms/dialog-form";
import { useState } from "react";
import { ArrowLeftRight, Info } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { DetailSection, Timeline } from "@/shared/asset-ui";
import { ErrorState } from "@/components/common/feedback";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { ConfirmRecordAction, useRecordMutation } from "@/shared/record-action";
import type { AssetSummary } from "@/services/assets";
import { errorMessage } from "@/lib/api";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import {
  WorkflowStatus,
  modelOf,
  useRecords,
  type Named,
} from "@/shared/workflow-ui";
import {
  createTransferRequest,
  transferActionPath,
  type Transfer,
} from "../api/transfers";
import { formatStatus, nameOf, stamp } from "@/lib/record-format";
import type { RowActionDialog } from "@/shared/record-row-menu";

const formSchema = z.object({
  assetId: z.string().min(1, "Select a pool asset."),
  toDepartmentId: z.string().min(1, "Select a department."),
  transferReason: z.string().trim().min(5).max(1000),
});
export const option = ({ id, name }: Named) => ({
  value: String(id),
  label: name,
});

export function CreateTransfer({ transfers }: { transfers: Transfer[] }) {
  const [open, setOpen] = useState(false);
  const available = useRecords<AssetSummary>("/assets", open, {
    status: "AVAILABLE",
  });
  const departments = useRecords<Named>("/departments", open);
  const mutation = useRecordMutation();
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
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
            mutation.mutate(createTransferRequest(values), {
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
              .map(option)}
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
  action: "cancel" | "complete";
  dialog?: RowActionDialog;
  onSaved?: () => void;
}) {
  const cancelling = action === "cancel";
  return (
    <ConfirmRecordAction
      variant={cancelling ? "destructive" : "default"}
      label={cancelling ? "Cancel Transfer" : "Confirm Receipt"}
      description={
        cancelling
          ? "Cancel this pending movement and leave the asset at its source?"
          : "Confirm that the destination department received the asset."
      }
      endpoint={transferActionPath(transfer.id, action)}
      control={dialog?.control}
      restoreFocus={dialog?.restoreFocus}
      onSaved={onSaved}
      successMessage={
        cancelling
          ? `Transfer TRF-${transfer.id} cancelled`
          : `Transfer TRF-${transfer.id} received by ${transfer.toDepartment.name}`
      }
    />
  );
}

export function TransferDetails({
  transfer,
  close,
  restoreFocus,
}: {
  transfer: Transfer | undefined;
  close: () => void;
  restoreFocus: () => void;
}) {
  return (
    <Sheet
      open={Boolean(transfer)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog @container/transfer-sheet"
        closeLabel="Close transfer details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          {transfer && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-medium text-primary">
                TRF-{transfer.id}
              </span>
              <WorkflowStatus status={transfer.status} />
            </div>
          )}
          <SheetTitle>Transfer Details</SheetTitle>
          <SheetDescription>
            {transfer ? modelOf(transfer.asset) : "Inventory movement"}
          </SheetDescription>
        </SheetHeader>
        {transfer && (
          <SheetBody className="@container/transfer-details">
            <DetailSection
              title="Asset Information"
              fieldsClassName="@sm/transfer-details:grid-cols-2"
              fields={[
                {
                  label: "Tag",
                  value: (
                    <DetailLink
                      className="text-primary hover:underline"
                      to={`/inventory/${transfer.assetId}`}
                    >
                      {transfer.asset.assetTag}
                    </DetailLink>
                  ),
                },
                { label: "Model", value: modelOf(transfer.asset) },
                { label: "Serial Number", value: transfer.asset.serialNumber },
                {
                  label: "Lifecycle Status",
                  value: formatStatus(transfer.asset.status),
                },
              ]}
            />
            <DetailSection
              title="Route &amp; Receipt"
              fieldsClassName="@sm/transfer-details:grid-cols-2"
              fields={[
                {
                  label: "Source Department",
                  value: transfer.fromDepartment.name,
                },
                {
                  label: "Destination Department",
                  value: transfer.toDepartment.name,
                },
                {
                  label: "Transfer Reason",
                  value: transfer.transferReason,
                  fullWidth: true,
                },
                {
                  label: "Initiated By",
                  value: <UserProfileLink person={transfer.initiatedBy} />,
                },
                { label: "Created At", value: stamp(transfer.createdAt) },
                {
                  label: "Receiving Confirmation",
                  value: transfer.receivedAt ? (
                    <>
                      <UserProfileLink person={transfer.receivedBy} /> ·{" "}
                      {stamp(transfer.receivedAt)}
                    </>
                  ) : transfer.status === "CANCELLED" ? (
                    "Cancelled before receipt"
                  ) : (
                    "Awaiting destination receipt"
                  ),
                },
              ]}
            />
            <section className="dash-panel grid gap-3 p-4">
              <h3 className="dash-title">Transfer Timeline</h3>
              <Timeline
                items={[
                  {
                    id: "initiated",
                    title: "Transfer initiated",
                    date: transfer.createdAt,
                    detail: <UserProfileLink person={transfer.initiatedBy} />,
                  },
                  ...(transfer.receivedAt
                    ? [
                        {
                          id: "received",
                          title: "Destination confirmed receipt",
                          date: transfer.receivedAt,
                          detail: (
                            <UserProfileLink person={transfer.receivedBy} />
                          ),
                        },
                      ]
                    : []),
                ]}
              />
              {transfer.status === "CANCELLED" && (
                <p className="text-xs text-muted-foreground">
                  Cancelled before receipt. The asset stayed at the source.
                </p>
              )}
            </section>
          </SheetBody>
        )}
        {transfer?.status === "PENDING" && (
          <SheetFooter className="@max-xs/transfer-sheet:grid @max-xs/transfer-sheet:grid-cols-2">
            <TransferConfirmation
              transfer={transfer}
              action="cancel"
              onSaved={close}
            />
            <TransferConfirmation
              transfer={transfer}
              action="complete"
              onSaved={close}
            />
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
