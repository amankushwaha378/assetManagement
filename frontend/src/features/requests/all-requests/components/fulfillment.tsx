import { zodResolver } from "@hookform/resolvers/zod";
import { PackageCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
import { DialogForm } from "@/components/forms/dialog-form";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { useCreateAssignment } from "@/hooks/useAssignments";
import { isOperator, type User } from "@/features/auth";
import { errorMessage } from "@/lib/api";
import { stamp } from "@/lib/record-format";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useFulfillmentAssets, useRequestDetails } from "@/hooks/useRequests";
import { requestCode, requestedModelName as modelName } from "../../lib/requests.format";
import { fulfillmentSchema, type FulfillmentValues } from "../../lib/requests.schema";
import type { AssetRequest } from "../../lib/requests.types";

export function FulfillRequestForm({
  row,
  cancel,
  onFulfilled,
  inDialog = false,
}: {
  row: AssetRequest;
  cancel: () => void;
  onFulfilled: () => void;
  inDialog?: boolean;
}) {
  const form = useForm<FulfillmentValues>({
    resolver: zodResolver(fulfillmentSchema),
    defaultValues: { assetId: "", expectedReturnDate: "" },
  });
  const assets = useFulfillmentAssets(row.categoryId, row.modelId);
  const available =
    assets.data?.filter(
      (asset) => !asset.assignedTo && !asset.hasPendingTransfer,
    ) ?? [];
  const mutation = useCreateAssignment();
  const heading = useRef<HTMLHeadingElement>(null);
  const canAssign = assets.isSuccess && available.length > 0;
  const requestedAsset = row.model ? modelName(row.model) : row.category.name;

  useEffect(() => {
    heading.current?.focus();
  }, []);

  async function fulfill({
    assetId,
    expectedReturnDate,
  }: FulfillmentValues) {
    if (
      !canAssign ||
      !available.some((asset) => String(asset.id) === assetId)
    ) {
      form.setError(
        "assetId",
        { message: "Choose an asset that is still available." },
        { shouldFocus: true },
      );
      return;
    }
    const result = await mutation
      .mutateAsync({
        requestId: row.id,
        assignedTo: row.requestedBy,
        assetId: Number(assetId),
        expectedReturnDate: expectedReturnDate || undefined,
      })
      .catch(() => {
        void assets.refetch();
        return undefined;
      });
    if (!result) return;
    toast.success(`${requestCode(row.id)} fulfilled`);
    onFulfilled();
  }

  return (
    <DialogForm
      aria-label="Fulfill Request"
      className="dash-panel grid w-full grid-cols-1 gap-3 p-3"
      noValidate
      onSubmit={form.handleSubmit(fulfill)}
    >
      {!inDialog && (
        <div className="grid gap-1">
          <h3 ref={heading} tabIndex={-1} className="dash-title outline-none">
            Fulfill Request
          </h3>
          <p className="text-sm text-muted-foreground">
            Assign an available asset to{" "}
            <UserProfileLink person={row.requester} />.
          </p>
        </div>
      )}
      <FormField
        control={form.control}
        name="assetId"
        label="Available asset"
        type="select"
        required
        wrapSelectLabel
        options={available.map((asset) => ({
          value: String(asset.id),
          label: asset.displayName,
        }))}
        disabled={!canAssign || mutation.isPending}
        placeholder={
          assets.isPending
            ? "Loading available assets…"
            : assets.isError
              ? "Could not load assets"
              : canAssign
                ? "Select an asset"
                : "No matching assets"
        }
      />
      {assets.isError && (
        <ErrorState
          message={errorMessage(assets.error)}
          retry={() => void assets.refetch()}
        />
      )}
      {assets.isSuccess && !available.length && (
        <p
          role="status"
          className="wrap-anywhere text-sm text-muted-foreground"
        >
          No available assets match {requestedAsset}.
        </p>
      )}
      <FormField
        control={form.control}
        name="expectedReturnDate"
        label="Expected return date"
        type="date"
        todayLimit="min"
        disabled={!canAssign || mutation.isPending}
      />
      {mutation.isError && (
        <ErrorState message={errorMessage(mutation.error)} />
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {assets.isSuccess && !available.length && (
          <Button
            type="button"
            variant="outline"
            disabled={assets.isFetching}
            onClick={() => void assets.refetch()}
          >
            Refresh availability
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={mutation.isPending}
          onClick={cancel}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={!canAssign || mutation.isPending}>
          {mutation.isPending ? "Assigning…" : "Assign Asset"}
        </Button>
      </div>
    </DialogForm>
  );
}

export function FulfillRequest({
  row,
  initiallyOpen,
  onFulfilled,
}: {
  row: AssetRequest;
  initiallyOpen: boolean;
  onFulfilled: () => void;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const trigger = useRef<HTMLButtonElement>(null);
  function closeForm() {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  return open ? (
    <FulfillRequestForm
      row={row}
      cancel={closeForm}
      onFulfilled={onFulfilled}
    />
  ) : (
    <Button
      ref={trigger}
      type="button"
      variant="default"
      size="lg"
      className="h-10 px-4 font-semibold pointer-coarse:h-11"
      onClick={() => setOpen(true)}
    >
      <PackageCheck aria-hidden="true" />
      Fulfill Request
    </Button>
  );
}

export function FulfilledRequestDetails({
  row,
  user,
}: {
  row: AssetRequest;
  user: User;
}) {
  const fulfillment = useRequestDetails(row.id, true);
  return (
    <section className="dash-panel grid gap-2 p-4">
      <h3 className="dash-title">Fulfillment &amp; Assignment</h3>
      {fulfillment.isPending && (
        <p role="status" className="text-xs text-muted-foreground">
          Loading assignment details.
        </p>
      )}
      {fulfillment.isError && (
        <ErrorState
          message={errorMessage(fulfillment.error)}
          retry={() => void fulfillment.refetch()}
        />
      )}
      {fulfillment.data?.data.assignments.map(
        ({ id, asset, assignedAt, receiptConfirmed, returnedAt }) => (
          <div key={id} className="grid gap-1 border-t pt-2 text-sm">
            <div className="flex flex-wrap items-center gap-x-2">
              {isOperator(user) ? (
                <DetailLink
                  to={`/inventory/${asset.id}`}
                  className="font-mono text-primary hover:underline"
                >
                  {asset.assetTag}
                </DetailLink>
              ) : (
                <span className="font-mono">{asset.assetTag}</span>
              )}
              <span className="text-muted-foreground">
                Serial {asset.serialNumber}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
              <span>
                Assigned <time dateTime={assignedAt}>{stamp(assignedAt)}</time>
              </span>
              <span>
                {returnedAt
                  ? `Returned ${stamp(returnedAt)}`
                  : receiptConfirmed
                    ? "Receipt confirmed"
                    : "Awaiting receipt confirmation"}
              </span>
            </div>
          </div>
        ),
      )}
      {row.requestedBy === user.id && (
        <Link
          to="/my/assets"
          className="w-fit text-sm text-primary hover:underline"
        >
          View My Assets
        </Link>
      )}
    </section>
  );
}
