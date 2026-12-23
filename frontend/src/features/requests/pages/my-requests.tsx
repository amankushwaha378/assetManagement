import {
  sortRecords,
  useRecordSort,
} from "@/components/data-table/record-sort";
import { useState } from "react";
import { CircleX } from "lucide-react";
import { Link } from "react-router-dom";
import { ErrorState } from "@/components/common/feedback";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { TableCell } from "@/components/ui/table";
import type { User } from "@/features/auth/session";
import { errorMessage } from "@/lib/api";
import { RowDetailButton, useRowDetails } from "@/shared/row-action";
import { RecordRowMenu } from "@/shared/record-row-menu";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import {
  ResetFiltersButton,
  matches,
  useRecords,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowHeader,
  WorkflowFilter,
  WorkflowSearch,
  WorkflowTable,
} from "@/shared/workflow-ui";
import { CancelAssetRequest } from "../components/cancel-asset-request";
import { CreateAssetRequest } from "../components/create-asset-request";
import { useRequestDetails, type DetailsSelection } from "../request-details";
import { statusInfo, statuses } from "../request-status";
import {
  requestCode,
  requestedModelName as modelName,
  type AssetRequest,
  type RequestStatus,
} from "../requests";
import { stamp, formatStatus } from "@/lib/record-format";

const personalStatusLabel = (status: RequestStatus) =>
  status === "PENDING" ? "Pending Approval" : formatStatus(status);

function PersonalRequestDrawer({ row, close, returnFocus }: DetailsSelection) {
  const requestDetails = useRequestDetails(
    row?.id,
    row?.status === "PENDING" || row?.status === "FULFILLED",
  );
  const pendingApprover = requestDetails.data?.data.pendingApprover;
  return (
    <Sheet
      open={Boolean(row)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close request details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus();
        }}
      >
        {row && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-primary">
                  {requestCode(row.id)}
                </span>
                <DashStatus
                  label={formatStatus(row.status)}
                  tone={statusInfo[row.status].tone}
                />
              </div>
              <SheetTitle>
                {row.category.name} ·{" "}
                {row.model ? modelName(row.model) : "Any eligible model"}
              </SheetTitle>
              <SheetDescription>
                Submitted{" "}
                <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
              </SheetDescription>
            </SheetHeader>
            <SheetBody>
              {row.status === "PENDING" && (
                <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
                  <p className="flex-1 basis-48 text-xs text-muted-foreground">
                    This request is still awaiting approval and can be
                    withdrawn.
                  </p>
                  <CancelAssetRequest id={row.id} onSaved={close} />
                </section>
              )}
              <section className="grid gap-3 rounded-xl border bg-card p-4">
                <h3 className="font-heading text-base font-semibold">
                  Request Details
                </h3>
                <dl className="grid grid-cols-1 gap-3 text-sm wrap-anywhere sm:grid-cols-2">
                  <div className="min-w-0">
                    <dt className="dash-label">Asset Category</dt>
                    <dd className="mt-1">{row.category.name}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="dash-label">Requested Model</dt>
                    <dd className="mt-1">
                      {row.model ? modelName(row.model) : "Any eligible model"}
                    </dd>
                  </div>
                  <div className="col-span-full min-w-0 border-t pt-2">
                    <dt className="dash-label">Reason</dt>
                    <dd className="mt-1 whitespace-pre-wrap">{row.reason}</dd>
                  </div>
                  {row.status === "CANCELLED" && (
                    <div className="col-span-full min-w-0 border-t pt-2">
                      <dt className="dash-label">Cancellation Reason</dt>
                      <dd className="mt-1 whitespace-pre-wrap">
                        {row.cancellationReason ?? "No reason recorded"}
                      </dd>
                    </div>
                  )}
                  <div className="col-span-full min-w-0 border-t pt-2">
                    <dt className="dash-label">Specifications</dt>
                    <dd className="mt-1 whitespace-pre-wrap text-muted-foreground">
                      {row.specifications || "No specifications provided"}
                    </dd>
                  </div>
                </dl>
              </section>
              <section className="grid gap-3 rounded-xl border bg-card p-4">
                <h3 className="font-heading text-base font-semibold">
                  Approval Decision
                </h3>
                {row.approvals.length ? (
                  row.approvals.map((approval) => (
                    <dl
                      key={approval.id}
                      className="grid grid-cols-1 gap-3 border-t pt-3 text-sm wrap-anywhere sm:grid-cols-2"
                    >
                      <div>
                        <dt className="dash-label">
                          {approval.decision === "APPROVED"
                            ? "Approved by"
                            : "Rejected by"}
                        </dt>
                        <dd className="mt-1">
                          <UserProfileLink person={approval.approver} />
                        </dd>
                      </div>
                      <div>
                        <dt className="dash-label">Decision Date</dt>
                        <dd className="mt-1 flex flex-wrap items-center gap-2">
                          <time
                            dateTime={approval.decidedAt}
                            className="dash-mono"
                          >
                            {stamp(approval.decidedAt)}
                          </time>
                          <DashStatus
                            label={formatStatus(approval.decision)}
                            tone={statusInfo[approval.decision].tone}
                          />
                        </dd>
                      </div>
                      {approval.remarks && (
                        <div className="col-span-full min-w-0">
                          <dt className="dash-label">Remarks</dt>
                          <dd className="mt-1 whitespace-pre-wrap text-muted-foreground">
                            {approval.remarks}
                          </dd>
                        </div>
                      )}
                    </dl>
                  ))
                ) : row.status === "PENDING" ? (
                  <dl className="border-t pt-3 text-sm wrap-anywhere">
                    <dt className="dash-label">Approver</dt>
                    <dd className="mt-1">
                      {requestDetails.isPending && (
                        <p
                          role="status"
                          className="text-xs text-muted-foreground"
                        >
                          Loading approver.
                        </p>
                      )}
                      {requestDetails.isError && (
                        <ErrorState
                          message={errorMessage(requestDetails.error)}
                          retry={() => void requestDetails.refetch()}
                        />
                      )}
                      {requestDetails.isSuccess &&
                        (pendingApprover ? (
                          <UserProfileLink person={pendingApprover} />
                        ) : (
                          "An administrator can review this request."
                        ))}
                    </dd>
                  </dl>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No approval decision recorded.
                  </p>
                )}
              </section>
              {row.status === "FULFILLED" && (
                <section className="grid gap-3 rounded-xl border border-[var(--dash-available)]/40 bg-[var(--positive-surface)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-heading text-base font-semibold text-[var(--positive-text)]">
                      Fulfillment &amp; Assignment
                    </h3>
                    <Link
                      to="/my/assets"
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      View in My Assets
                    </Link>
                  </div>
                  {requestDetails.isPending && (
                    <p role="status" className="text-xs text-muted-foreground">
                      Loading assignment details…
                    </p>
                  )}
                  {requestDetails.isError && (
                    <ErrorState
                      message={errorMessage(requestDetails.error)}
                      retry={() => void requestDetails.refetch()}
                    />
                  )}
                  {requestDetails.data?.data.assignments.map(
                    ({
                      id,
                      asset,
                      assignedAt,
                      receiptConfirmed,
                      returnedAt,
                    }) => (
                      <dl
                        key={id}
                        className="grid grid-cols-1 gap-3 border-t pt-3 text-xs wrap-anywhere sm:grid-cols-3"
                      >
                        <div>
                          <dt className="dash-label">Asset Tag</dt>
                          <dd className="mt-1 font-mono text-primary">
                            {asset.assetTag}
                          </dd>
                        </div>
                        <div>
                          <dt className="dash-label">Assigned Date</dt>
                          <dd className="mt-1 font-mono">
                            <time dateTime={assignedAt}>
                              {stamp(assignedAt)}
                            </time>
                          </dd>
                        </div>
                        <div>
                          <dt className="dash-label">
                            {returnedAt ? "Custody" : "Receipt"}
                          </dt>
                          <dd className="mt-1">
                            {returnedAt
                              ? `Returned ${stamp(returnedAt)}`
                              : receiptConfirmed
                                ? "Confirmed"
                                : "Awaiting confirmation"}
                          </dd>
                        </div>
                      </dl>
                    ),
                  )}
                </section>
              )}
            </SheetBody>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

const columnPriorities = {
  "Requested Model": "medium",
  Reason: "wide",
  "Submitted Date": "medium",
} as const;

export function MyRequests({ user }: { user: User }) {
  const list = useRecords<AssetRequest>("/requests", true, {
    requestedBy: String(user.id),
  });
  const [status, setStatus] = useState<RequestStatus | "">("");
  const [range, setRange] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const rows = list.data ?? [];
  const details = useRowDetails();
  const counts = {
    PENDING: 0,
    APPROVED: 0,
    FULFILLED: 0,
    REJECTED: 0,
    CANCELLED: 0,
  };
  for (const row of rows) counts[row.status]++;
  const since = Date.now() - Number(range) * 86_400_000;
  const filtered = sortRecords(
    rows.filter(
      (row) =>
        (!status || row.status === status) &&
        (!range || Date.parse(row.createdAt) >= since) &&
        matches(
          search,
          requestCode(row.id),
          String(row.id),
          row.category.name,
          row.model ? modelName(row.model) : "Any eligible model",
          row.reason,
        ),
    ),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => row.category.name },
  );
  const hasFilters = Boolean(
    search.trim() || status || range || sort.value !== "newest",
  );
  const change =
    <T extends string>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowHeader
        compact
        title="My Requests"
        description="Track your equipment requests, approval decisions, and assignments."
      />
      <WorkflowFilterBar
        responsive
        label="Request Filters"
        chips={
          <WorkflowChips<RequestStatus | "">
            segmented
            label="Request status"
            value={status}
            change={change<RequestStatus | "">(setStatus)}
            items={[
              {
                value: "",
                label: "All",
                count: list.isSuccess ? rows.length : undefined,
              },
              ...statuses.map((value) => ({
                value,
                label: personalStatusLabel(value),
                count: list.isSuccess ? counts[value] : undefined,
              })),
            ]}
          />
        }
        actions={
          <>
            <CreateAssetRequest />
          </>
        }
        search={
          <WorkflowSearch
            label="Search ID, category, model, or reason…"
            placeholder="Search requests…"
            {...searchInput}
          />
        }
      >
        <WorkflowFilter
          label="Filter by submission date"
          fieldLabel="Date"
          value={range}
          onChange={change(setRange)}
          options={[
            { value: "", label: "All Time" },
            { value: "30", label: "Last 30 Days" },
            { value: "90", label: "Last 90 Days" },
          ]}
        />
        <ResetFiltersButton
          disabled={!hasFilters}
          onReset={() => {
            resetSearch();
            setStatus("");
            setRange("");
            sort.onChange("newest");
          }}
        />
      </WorkflowFilterBar>
      <WorkflowTable
        title="My Request History"
        unit={filtered.length === 1 ? "request" : "requests"}
        rows={filtered}
        compact
        columnPriorities={columnPriorities}
        className="[&_[data-slot=table-cell]]:py-1.5"
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        sortHeaders={{ Category: sort.name, "Submitted Date": sort.date }}
        headers={[
          "Request ID",
          "Category",
          "Requested Model",
          "Reason",
          "Submitted Date",
          "Status",
          "Actions",
        ]}
        empty={
          hasFilters ? "No requests match your filters" : "No requests yet"
        }
        render={(row) => (
          <>
            <TableCell>
              <RowDetailButton
                id={`my-request-detail-${row.id}`}
                data-row-action={undefined}
                className="cursor-pointer rounded-sm font-mono text-xs font-medium focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
                aria-label={`Details for ${requestCode(row.id)}`}
                onClick={(event) => details.open(event, row.id)}
              >
                {requestCode(row.id)}
              </RowDetailButton>
            </TableCell>
            <TableCell className="text-xs">{row.category.name}</TableCell>
            <TableCell
              data-column-priority={columnPriorities["Requested Model"]}
              className="text-xs"
            >
              {row.model ? (
                modelName(row.model)
              ) : (
                <span className="text-muted-foreground">
                  Any eligible model
                </span>
              )}
            </TableCell>
            <TableCell
              data-column-priority={columnPriorities.Reason}
              className="max-w-64 text-xs text-muted-foreground"
            >
              <span className="line-clamp-2 min-w-24 wrap-anywhere whitespace-normal">
                {row.reason}
              </span>
            </TableCell>
            <TableCell
              data-column-priority={columnPriorities["Submitted Date"]}
              className="dash-mono"
            >
              <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
            </TableCell>
            <TableCell>
              <DashStatus
                label={formatStatus(row.status)}
                tone={statusInfo[row.status].tone}
              />
            </TableCell>
            <TableCell className="w-px text-right">
              <RecordRowMenu
                recordCode={requestCode(row.id)}
                detailButtonId={`my-request-detail-${row.id}`}
                actions={
                  row.status === "PENDING" && row.requestedBy === user.id
                    ? [
                        {
                          label: "Cancel Request",
                          icon: CircleX,
                          variant: "destructive",
                          render: (dialog) => (
                            <CancelAssetRequest id={row.id} dialog={dialog} />
                          ),
                        },
                      ]
                    : []
                }
              />
            </TableCell>
          </>
        )}
      />
      <PersonalRequestDrawer
        row={rows.find((row) => row.id === details.id)}
        close={details.close}
        returnFocus={details.restoreFocus}
      />
    </div>
  );
}
