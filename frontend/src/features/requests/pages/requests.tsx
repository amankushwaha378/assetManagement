import {
  sortRecords,
  useRecordSort,
} from "@/components/data-table/record-sort";
import { DialogForm } from "@/components/forms/dialog-form";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useEffect, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Download, PackageCheck } from "lucide-react";
import { dateWithTodayLimit } from "@/lib/calendar-date";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { useUrlFilter } from "@/lib/use-url-filter";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TableCell } from "@/components/ui/table";
import { downloadCsv } from "@/lib/csv";
import { errorMessage } from "@/lib/api";
import type { AssetSummary } from "@/services/assets";
import {
  requestCode,
  requestColumnPriorities,
  requestedModelName as modelName,
  type AssetRequest,
  type RequestStatus,
} from "@/features/requests/requests";
import { isOperator } from "@/features/auth/permissions";
import type { User } from "@/features/auth/session";
import { ErrorState } from "@/components/common/feedback";
import { FormField } from "@/components/forms/form-field";
import { useRecordMutation } from "@/shared/record-action";
import { RowDetailButton, useLinkedRowDetails } from "@/shared/row-action";
import { RecordRowMenu, type RecordRowAction } from "@/shared/record-row-menu";
import { DashStatus } from "@/shared/stitch-status";
import {
  ResetFiltersButton,
  matches,
  useRecords,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowFilter,
  WorkflowSearch,
  WorkflowTable,
  type Named,
} from "@/shared/workflow-ui";
import {
  requestReviewActions,
  RequestDetailsDrawer,
} from "../components/review-dialog";
import { useRequestDetails } from "../request-details";
import { statusInfo, statuses } from "../request-status";
import { formatStatus, nameOf, stamp } from "@/lib/record-format";

const requestHeaders = [
  "Request ID",
  "Category",
  "Requested Model",
  "Requester",
  "Reason",
  "Submitted Date",
  "Status",
];

function exportRequests(rows: AssetRequest[]) {
  downloadCsv("assetflow-requests.csv", [
    requestHeaders,
    ...rows.map((row) => [
      requestCode(row.id),
      row.category.name,
      row.model ? modelName(row.model) : "Any model",
      nameOf(row.requester),
      row.reason,
      stamp(row.createdAt),
      formatStatus(row.status),
    ]),
  ]);
}

const categoryOption = ({ id, name }: Named) => ({
  value: String(id),
  label: name,
});
function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return (
    <DashStatus
      tone={statusInfo[status].tone}
      label={formatStatus(status)}
      uppercase
    />
  );
}

const fulfillmentSchema = z.object({
  assetId: z.string().min(1, "Select an available asset."),
  expectedReturnDate: z.union([
    z.literal(""),
    dateWithTodayLimit("Expected return date", "min"),
  ]),
});

function FulfillRequestForm({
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
  const form = useForm<z.infer<typeof fulfillmentSchema>>({
    resolver: zodResolver(fulfillmentSchema),
    defaultValues: { assetId: "", expectedReturnDate: "" },
  });
  const assets = useRecords<AssetSummary>("/assets", true, {
    status: "AVAILABLE",
    categoryId: String(row.categoryId),
    ...(row.modelId ? { modelId: String(row.modelId) } : {}),
  });
  const available =
    assets.data?.filter(
      (asset) => !asset.assignedTo && !asset.hasPendingTransfer,
    ) ?? [];
  const mutation = useRecordMutation();
  const heading = useRef<HTMLHeadingElement>(null);
  const canAssign = assets.isSuccess && available.length > 0;
  const requestedAsset = row.model ? modelName(row.model) : row.category.name;

  useEffect(() => {
    heading.current?.focus();
  }, []);

  async function fulfill({
    assetId,
    expectedReturnDate,
  }: z.infer<typeof fulfillmentSchema>) {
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
        endpoint: "/assignments",
        method: "POST",
        body: {
          requestId: row.id,
          assignedTo: row.requestedBy,
          assetId: Number(assetId),
          expectedReturnDate: expectedReturnDate || undefined,
        },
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

function FulfillRequest({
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

function FulfilledRequestDetails({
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

export default function Requests({ user }: { user: User }) {
  const list = useRecords<AssetRequest>("/requests");
  const categories = useRecords<Named>("/categories");
  const [status, setStatus] = useUrlFilter("status", ["", ...statuses], "");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const rows = list.data ?? [];
  const details = useLinkedRowDetails("fulfill");
  const selectedRequest = rows.find((row) => row.id === details.id);
  const counts = {
    PENDING: 0,
    APPROVED: 0,
    FULFILLED: 0,
    REJECTED: 0,
    CANCELLED: 0,
  };
  for (const row of rows) counts[row.status]++;
  const filtered = sortRecords(
    rows.filter(
      (row) =>
        (!status || row.status === status) &&
        (!category || String(row.categoryId) === category) &&
        matches(
          search,
          requestCode(row.id),
          String(row.id),
          row.model && modelName(row.model),
          row.reason,
          nameOf(row.requester),
        ),
    ),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => nameOf(row.requester) },
  );
  const filter =
    <T extends string>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };
  const filtersActive = Boolean(
    status || category || search.trim() || sort.value !== "newest",
  );
  const categoryOptions = categories.data ?? [
    ...new Map(rows.map((row) => [row.categoryId, row.category])).values(),
  ];
  function rowActions(row: AssetRequest): RecordRowAction[] {
    if (row.status !== "APPROVED" || !isOperator(user)) {
      const actions = requestReviewActions(row, user, "all", () => void list.refetch());
      if (row.status === "PENDING" && isOperator(user))
        actions.push({
          label: "Fulfill Request",
          icon: PackageCheck,
          unavailableReason: "The request must be approved first.",
        });
      return actions;
    }
    return [
      {
        label: "Fulfill Request",
        icon: PackageCheck,
        render: (dialog) => {
          const close = () => dialog.control.onOpenChange(false);
          return (
            <Dialog {...dialog.control}>
              <DialogContent
                className="responsive-workflow-dialog max-w-[36rem]"
                onCloseAutoFocus={dialog.onCloseAutoFocus}
              >
                <DialogHeader>
                  <DialogTitle>Fulfill Request</DialogTitle>
                  <DialogDescription>
                    {requestCode(row.id)} · {nameOf(row.requester)}
                  </DialogDescription>
                </DialogHeader>
                <FulfillRequestForm
                  inDialog
                  row={row}
                  cancel={close}
                  onFulfilled={close}
                />
              </DialogContent>
            </Dialog>
          );
        },
      },
    ];
  }
  return (
    <div className="grid min-w-0 gap-4">
      <WorkflowFilterBar
        responsive
        label="Request Filters"
        chips={
          <WorkflowChips<RequestStatus | "">
            segmented
            label="Request status"
            value={status}
            change={filter<RequestStatus | "">(setStatus)}
            items={[
              {
                value: "",
                label: "All",
                count: list.isSuccess ? rows.length : undefined,
              },
              ...statuses.map((value) => ({
                value,
                label: formatStatus(value),
                count: list.isSuccess ? counts[value] : undefined,
              })),
            ]}
          />
        }
        actions={
          <Button
            type="button"
            variant="outline"
            disabled={!list.isSuccess || !filtered.length}
            onClick={() => exportRequests(filtered)}
          >
            <Download data-icon="inline-start" aria-hidden="true" />
            Export CSV
          </Button>
        }
        search={
          <WorkflowSearch
            label="Search ID, model, reason, requester…"
            placeholder="Search requests…"
            {...searchInput}
          />
        }
      >
        <WorkflowFilter
          label="Asset category"
          fieldLabel="Category"
          value={category}
          onChange={filter(setCategory)}
          options={[
            { value: "", label: "All" },
            ...categoryOptions.map(categoryOption),
          ]}
        />
        <ResetFiltersButton
          disabled={
            !search.trim() && !category && !status && sort.value === "newest"
          }
          onReset={() => {
            resetSearch();
            setCategory("");
            setStatus("");
            sort.onChange("newest");
          }}
        />
      </WorkflowFilterBar>
      <WorkflowTable
        title="All Requests"
        unit="requests"
        rows={filtered}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        sortHeaders={{ Requester: sort.name, "Submitted Date": sort.date }}
        headers={[...requestHeaders, "Actions"]}
        columnPriorities={requestColumnPriorities}
        empty={filtersActive ? "No matching requests" : "No requests yet"}
        render={(row) => (
          <>
            <TableCell className="px-3">
              <RowDetailButton
                id={`all-request-detail-${row.id}`}
                data-row-action={undefined}
                className="cursor-pointer rounded-sm font-mono text-xs font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
                aria-label={`Details for ${requestCode(row.id)}`}
                onClick={(event) => details.open(event, row.id)}
              >
                {requestCode(row.id)}
              </RowDetailButton>
            </TableCell>
            <TableCell
              data-column-priority={requestColumnPriorities.Category}
              className="px-3 text-xs"
            >
              {row.category.name}
            </TableCell>
            <TableCell
              data-column-priority={requestColumnPriorities["Requested Model"]}
              className="px-3 text-xs"
            >
              {row.model ? (
                modelName(row.model)
              ) : (
                <span className="text-muted-foreground">Any model</span>
              )}
            </TableCell>
            <TableCell className="px-3 text-xs">
              {nameOf(row.requester)}
            </TableCell>
            <TableCell
              data-column-priority={requestColumnPriorities.Reason}
              className="max-w-72 px-3 text-xs text-muted-foreground"
            >
              <span className="line-clamp-2 min-w-24 wrap-anywhere">
                {row.reason}
              </span>
            </TableCell>
            <TableCell
              data-column-priority={requestColumnPriorities["Submitted Date"]}
              className="dash-mono px-3"
            >
              <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
            </TableCell>
            <TableCell className="px-3">
              <RequestStatusBadge status={row.status} />
            </TableCell>
            <TableCell className="w-px text-right">
              <RecordRowMenu
                recordCode={requestCode(row.id)}
                detailButtonId={`all-request-detail-${row.id}`}
                actions={rowActions(row)}
              />
            </TableCell>
          </>
        )}
      />
      <RequestDetailsDrawer
        view="all"
        row={selectedRequest}
        user={user}
        close={details.close}
        restoreFocus={details.restoreFocus}
        refresh={() => void list.refetch()}
      >
        {selectedRequest?.status === "FULFILLED" && (
          <FulfilledRequestDetails row={selectedRequest} user={user} />
        )}
        {selectedRequest?.status === "APPROVED" && isOperator(user) && (
          <div className="flex justify-end">
            <FulfillRequest
              key={selectedRequest.id}
              row={selectedRequest}
              initiallyOpen={details.linked}
              onFulfilled={details.close}
            />
          </div>
        )}
      </RequestDetailsDrawer>
    </div>
  );
}
