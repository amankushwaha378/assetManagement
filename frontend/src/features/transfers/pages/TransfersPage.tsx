import { sortRecords } from "@/components/data-table/record-sort";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useState } from "react";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useLinkedRowDetails } from "@/hooks/use-row-details";
import {
  ResetFiltersButton,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowFilter,
  WorkflowHeader,
  WorkflowSearch,
  matches,
  modelOf,
} from "@/shared/workflow-ui";
import { useTransfers } from "@/hooks/useTransfers";
import { CreateTransferDialog } from "../components/CreateTransferDialog";
import { TransferDetails } from "../components/TransferDetails";
import { TransfersTable } from "../components/TransfersTable";
import { nameOf, formatStatus } from "@/lib/record-format";
import { useUrlFilter } from "@/hooks/use-url-filter";

const statuses = ["PENDING", "COMPLETED", "CANCELLED"] as const;
export default function TransfersPage() {
  const list = useTransfers();
  const [status, setStatus] = useUrlFilter("status", ["", ...statuses], "");
  const [dept, setDept] = useState("");
  const [range, setRange] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const details = useLinkedRowDetails("transfer");
  const rows = list.data ?? [];
  const filter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };
  const departments = [
    ...new Map(
      rows
        .flatMap((row) => [row.fromDepartment, row.toDepartment])
        .map((value) => [value.id, value]),
    ).values(),
  ];
  const since = range ? Date.now() - Number(range) * 86_400_000 : 0;
  const filtered = sortRecords(
    rows.filter(
      (row) =>
        (!status || row.status === status) &&
        (!dept ||
          [row.fromDepartment, row.toDepartment].some(
            ({ id }) => String(id) === dept,
          )) &&
        Date.parse(row.createdAt) >= since &&
        matches(
          search,
          `TRF-${row.id}`,
          row.asset.assetTag,
          modelOf(row.asset),
          nameOf(row.initiatedBy),
          row.transferReason,
        ),
    ),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => row.asset.assetTag },
  );
  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowHeader
        compact
        title="Inventory Transfers"
        description="Move available inventory between departments and confirm receipt."
      />
      <WorkflowFilterBar
        responsive
        label="Filter Transfers"
        chips={
          <WorkflowChips
            segmented
            label="Transfer status"
            value={status}
            change={(value) => {
              setStatus(value);
              setPage(1);
            }}
            items={[
              { value: "", label: "All", count: rows.length },
              ...statuses.map((value) => ({
                value,
                label: formatStatus(value),
                count: rows.filter((row) => row.status === value).length,
              })),
            ]}
          />
        }
        actions={<>{list.isSuccess && <CreateTransferDialog transfers={rows} />}</>}
        search={<WorkflowSearch label="Search transfers…" {...searchInput} />}
      >
        <WorkflowFilter
          label="Department"
          value={dept}
          onChange={filter(setDept)}
          options={[
            { value: "", label: "All" },
            ...departments.map(({ id, name }) => ({ value: String(id), label: name })),
          ]}
        />
        <WorkflowFilter
          label="Date range"
          value={range}
          onChange={filter(setRange)}
          options={[
            { value: "", label: "All" },
            { value: "7", label: "Last 7 Days" },
            { value: "30", label: "Last 30 Days" },
          ]}
        />
        <ResetFiltersButton
          disabled={
            !dept &&
            !status &&
            !search.trim() &&
            !range &&
            sort.value === "newest"
          }
          onReset={() => {
            setDept("");
            setStatus("");
            resetSearch();
            setRange("");
            sort.onChange("newest");
          }}
        />
      </WorkflowFilterBar>
      <TransfersTable
        status={status}
        rows={filtered}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        sort={sort}
        openDetails={details.open}
      />
      <TransferDetails
        transfer={rows.find((row) => row.id === details.id)}
        close={details.close}
        restoreFocus={details.restoreFocus}
      />
    </div>
  );
}
