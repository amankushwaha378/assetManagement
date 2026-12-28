import {
  sortRecords,
  useRecordSort,
} from "@/components/data-table/record-sort";
import { useState } from "react";
import { CircleX } from "lucide-react";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { TableCell } from "@/components/ui/table";
import type { User } from "@/features/auth";
import { RowDetailButton, useRowDetails } from "@/shared/row-action";
import { RecordRowMenu } from "@/shared/record-row-menu";
import { DashStatus } from "@/shared/stitch-status";
import {
  ResetFiltersButton,
  matches,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowHeader,
  WorkflowFilter,
  WorkflowSearch,
  WorkflowTable,
} from "@/shared/workflow-ui";
import { CancelAssetRequest } from "../components/cancel-asset-request";
import { CreateAssetRequest } from "../components/create-asset-request";
import { useMyRequests } from "../hooks/useRequests";
import { PersonalRequestDrawer } from "../components/PersonalRequestDrawer";
import { personalStatusLabel, statusInfo, statuses } from "../lib/request-status";
import { requestCode, requestedModelName as modelName } from "../lib/requests.format";
import type { RequestStatus } from "../lib/requests.types";
import { stamp, formatStatus } from "@/lib/record-format";

const columnPriorities = {
  "Requested Model": "medium",
  Reason: "wide",
  "Submitted Date": "medium",
} as const;

export default function MyRequestsPage({ user }: { user: User }) {
  const list = useMyRequests(user.id);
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
