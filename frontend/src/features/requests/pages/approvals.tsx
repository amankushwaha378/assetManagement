import { sortRecords, useRecordSort } from "@/components/data-table/record-sort";
import {
  useSearchFilter } from "@/components/data-table/use-debounced-search";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TableCell } from "@/components/ui/table";
import { downloadCsv } from "@/lib/csv";
import { departmentLabel,
  modelLabel,
  QueueStatus } from "../components/approval-display";
import { RequestDetailsDrawer } from "../components/review-dialog";
import { requestCode, requestColumnPriorities,
  type AssetRequest } from "../requests";
import type { User } from "@/features/auth/session";
import {
  useExportSelection } from "@/components/data-table/export-selection";
import { RowDetailButton,
  useLinkedRowDetails } from "@/shared/row-action";
import {
  ResetFiltersButton,
  ExportCsvButton,
  matches,
  useRecords,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowFilter,
  WorkflowSearch,
  WorkflowTable,
  type Named,
} from "@/shared/workflow-ui";
import { nameOf, stamp, formatStatus } from "@/lib/record-format";

const queueStatuses = ["PENDING", "APPROVED", "REJECTED"] as const;
type QueueFilter = (typeof queueStatuses)[number] | "";
interface Department extends Named {
  managerId: number | null;
}

const queueHeaders = [
  "Request ID",
  "Requester",
  "Department",
  "Category",
  "Requested Model",
  "Reason",
  "Submitted Date",
  "Status",
];
const filterOption = ({ id, name }: Named) => ({
  value: String(id),
  label: name,
});

function exportQueue(rows: AssetRequest[]) {
  downloadCsv("assetflow-approvals.csv", [
    queueHeaders,
    ...rows.map((row) => [
      requestCode(row.id),
      nameOf(row.requester),
      departmentLabel(row),
      row.category.name,
      modelLabel(row),
      row.reason,
      stamp(row.createdAt),
      formatStatus(row.status),
    ]),
  ]);
}

export default function ApprovalsQueue({ user }: { user: User }) {
  const list = useRecords<AssetRequest>("/requests", true, {
    reviewQueue: true,
  });
  const departments = useRecords<Department>("/departments");
  const [status, setStatus] = useState<QueueFilter>("PENDING");
  const [department, setDepartment] = useState("");
  const [category, setCategory] = useState("");
  const [range, setRange] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const details = useLinkedRowDetails("request");
  const admin = user.roles.includes("ADMIN");
  const rows = list.data ?? [];
  const scope = departments.data?.filter(
    (item) => admin || item.managerId === user.id,
  );
  const displayedDepartments = scope ?? [
    ...new Map(
      rows.flatMap((row) =>
        row.requester.department
          ? [[row.requester.department.id, row.requester.department] as const]
          : [],
      ),
    ).values(),
  ];
  const categories = [
    ...new Map(rows.map((row) => [row.categoryId, row.category])).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const departmentOptions = displayedDepartments.map(filterOption);
  if (rows.some((row) => !row.requester.department)) {
    departmentOptions.push({ value: "none", label: "No department" });
  }
  const showDepartment = admin || Boolean(department) || departmentOptions.length > 1;
  const showCategory = admin || Boolean(category) || categories.length > 1;
  const counts = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
  for (const row of rows) {
    if (
      row.status === "PENDING" ||
      row.status === "APPROVED" ||
      row.status === "REJECTED"
    )
      counts[row.status]++;
  }
  const since = Date.now() - Number(range) * 86_400_000;
  const filtered = sortRecords(rows.filter(
    (row) =>
      (!status || row.status === status) &&
      (!department ||
        String(row.requester.department?.id ?? "none") === department) &&
      (!category || String(row.categoryId) === category) &&
      (!range || Date.parse(row.createdAt) >= since) &&
      matches(
        search,
        requestCode(row.id),
        String(row.id),
        nameOf(row.requester),
        departmentLabel(row),
        row.category.name,
        modelLabel(row),
        row.reason,
      ),
  ), sort.value, (row) => row.createdAt, { name: (row) => nameOf(row.requester) });
  const hasFilters = Boolean(department || category || range || search.trim() || sort.value !== "newest");
  const selection = useExportSelection(filtered, (row) => requestCode(row.id), JSON.stringify([status, department, category, range, search]));
  function change<T extends string>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowFilterBar
        responsive
        label="Approval filters"
        chips={
          <WorkflowChips<QueueFilter> segmented
            label="Request status"
            value={status}
            change={change<QueueFilter>(setStatus)}
            items={[
              ...queueStatuses.map((value) => ({
                value,
                label: formatStatus(value),
                count: list.isSuccess ? counts[value] : undefined,
              })),
              {
                value: "",
                label: "All Statuses",
                count: list.isSuccess ? rows.length : undefined,
              },
            ]}
          />
        }
        actions={
          <ExportCsvButton disabled={!list.isSuccess} selectedCount={selection.selectedRows.length} totalCount={filtered.length}
            onExport={(scope) => exportQueue(scope === "all" ? filtered : selection.selectedRows)} />
        }
        search={<WorkflowSearch
          label="Search ID, requester, model…"
          placeholder="Search approvals…"
          {...searchInput}
        />}
      >
        {showDepartment && <WorkflowFilter
          label="Filter by department" fieldLabel="Department"
          value={department}
          onChange={change(setDepartment)}
          options={[
            { value: "", label: "All" },
            ...departmentOptions,
          ]}
        />}
        {showCategory && <WorkflowFilter
          label="Filter by category" fieldLabel="Category"
          value={category}
          onChange={change(setCategory)}
          options={[
            { value: "", label: "All" },
            ...categories.map(filterOption),
          ]}
        />}
        <WorkflowFilter
          label="Filter by submission date" fieldLabel="Date"
          value={range}
          onChange={change(setRange)}
          options={[
            { value: "", label: "Any" },
            { value: "7", label: "Last 7 Days" },
            { value: "30", label: "Last 30 Days" },
          ]}
        />
        <ResetFiltersButton disabled={status === "PENDING" && !hasFilters} onReset={() => {
          setStatus("PENDING"); setDepartment(""); setCategory(""); setRange(""); resetSearch(); sort.onChange("newest");
        }} />
      </WorkflowFilterBar>
      <WorkflowTable
        title="Approval Requests"
        unit="requests"
        rows={filtered}
        selection={selection}
        sortHeaders={{ Requester: sort.name, "Submitted Date": sort.date }}
        headers={queueHeaders}
        columnPriorities={requestColumnPriorities}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        empty={
          status === "PENDING" && !hasFilters
            ? "No pending approvals"
            : "No matching requests"
        }
        render={(row) => (
          <>
            <TableCell className="px-3">
              <RowDetailButton
                className="font-mono text-xs font-medium whitespace-nowrap"
                aria-label={`Details for ${requestCode(row.id)}`}
                onClick={(event) => details.open(event, row.id)}
              >
                {requestCode(row.id)}
              </RowDetailButton>
            </TableCell>
            <TableCell className="px-3 text-xs">
              {nameOf(row.requester)}
              {row.requestedBy === user.id && (
                <span className="text-muted-foreground"> (You)</span>
              )}
            </TableCell>
            <TableCell data-column-priority={requestColumnPriorities.Department} className="px-3 text-xs text-muted-foreground">
              {departmentLabel(row)}
            </TableCell>
            <TableCell data-column-priority={requestColumnPriorities.Category} className="px-3 text-xs">{row.category.name}</TableCell>
            <TableCell data-column-priority={requestColumnPriorities["Requested Model"]} className="px-3 text-xs">{modelLabel(row)}</TableCell>
            <TableCell data-column-priority={requestColumnPriorities.Reason} className="max-w-56 px-3 text-xs text-muted-foreground">
              <span className="line-clamp-2 min-w-24 wrap-anywhere">
                {row.reason}
              </span>
            </TableCell>
            <TableCell data-column-priority={requestColumnPriorities["Submitted Date"]} className="dash-mono px-3">
              <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
            </TableCell>
            <TableCell className="px-3">
              <QueueStatus status={row.status} />
            </TableCell>
          </>
        )}
      />
      <RequestDetailsDrawer
        view="approvals"
        row={rows.find((row) => row.id === details.id)}
        user={user}
        close={details.close}
        restoreFocus={details.restoreFocus}
        refresh={() => void list.refetch()}
      />
    </div>
  );
}
