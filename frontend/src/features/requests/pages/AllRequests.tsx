import {
  sortRecords,
  useRecordSort,
} from "@/components/data-table/record-sort";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { useState } from "react";
import { Download, PackageCheck } from "lucide-react";
import { useUrlFilter } from "@/lib/use-url-filter";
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
import { requestCode, requestColumnPriorities, requestedModelName as modelName } from "../lib/requests.format";
import type { AssetRequest, RequestStatus } from "../lib/requests.types";
import { isOperator, type User } from "@/features/auth";
import { RowDetailButton, useLinkedRowDetails } from "@/shared/row-action";
import { RecordRowMenu, type RecordRowAction } from "@/shared/record-row-menu";
import { DashStatus } from "@/shared/stitch-status";
import {
  ResetFiltersButton,
  matches,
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
import { useRequestCategories, useRequests } from "../hooks/useRequests";
import { FulfillRequest, FulfillRequestForm, FulfilledRequestDetails } from "../components/RequestFulfillment";
import { statusInfo, statuses } from "../lib/request-status";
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

export default function AllRequests({ user }: { user: User }) {
  const list = useRequests();
  const categories = useRequestCategories();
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
