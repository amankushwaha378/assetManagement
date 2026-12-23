import {
  sortRecords,
  useRecordSort,
} from "@/components/data-table/record-sort";
import { useState } from "react";
import { CircleX, PackageCheck } from "lucide-react";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { TableCell } from "@/components/ui/table";
import { AssetIdentity } from "@/shared/asset-ui";
import { RowDetailButton, useLinkedRowDetails } from "@/shared/row-action";
import {
  ResetFiltersButton,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowFilter,
  WorkflowHeader,
  WorkflowSearch,
  WorkflowStatus,
  WorkflowTable,
  matches,
  modelOf,
} from "@/shared/workflow-ui";
import { useTransfers } from "../api/transfers";
import {
  CreateTransfer,
  option,
  TransferConfirmation,
  TransferDetails,
} from "../components/transfer-actions";
import { nameOf, stamp, formatStatus } from "@/lib/record-format";
import { useUrlFilter } from "@/lib/use-url-filter";
import { RecordRowMenu } from "@/shared/record-row-menu";

const statuses = ["PENDING", "COMPLETED", "CANCELLED"] as const;
const columnPriorities = {
  Asset: "medium",
  Source: "medium",
  "Initiated By": "wide",
  "Transfer Date": "wide",
} as const;

export function Transfers() {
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
        actions={<>{list.isSuccess && <CreateTransfer transfers={rows} />}</>}
        search={<WorkflowSearch label="Search transfers…" {...searchInput} />}
      >
        <WorkflowFilter
          label="Department"
          value={dept}
          onChange={filter(setDept)}
          options={[{ value: "", label: "All" }, ...departments.map(option)]}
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
      <WorkflowTable
        title={
          status
            ? `${formatStatus(status)} Transfers`
            : "All Inventory Transfers"
        }
        unit="transfers"
        rows={filtered}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        sortHeaders={{ Asset: sort.name, "Transfer Date": sort.date }}
        headers={[
          "Transfer ID",
          "Asset",
          "Source",
          "Destination",
          "Initiated By",
          "Transfer Date",
          "Status",
          "Actions",
        ]}
        columnPriorities={columnPriorities}
        empty="No transfers match your current filters"
        render={(row) => {
          const code = `TRF-${row.id}`;
          const detailButtonId = `transfer-detail-${row.id}`;
          const assetIdentity = (
            <AssetIdentity
              label={modelOf(row.asset)}
              tag={row.asset.assetTag}
            />
          );
          return (
            <>
              <TableCell>
                <RowDetailButton
                  id={detailButtonId}
                  data-row-action={undefined}
                  className="cursor-pointer rounded-sm font-mono text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
                  aria-label={`Details for ${code}`}
                  onClick={(event) => details.open(event, row.id)}
                >
                  {code}
                </RowDetailButton>
                <div className="@min-[36rem]/responsive-table:hidden">
                  {assetIdentity}
                </div>
              </TableCell>
              <TableCell data-column-priority={columnPriorities.Asset}>
                {assetIdentity}
              </TableCell>
              <TableCell
                data-column-priority={columnPriorities.Source}
                className="text-xs"
              >
                {row.fromDepartment.name}
              </TableCell>
              <TableCell className="text-xs">{row.toDepartment.name}</TableCell>
              <TableCell
                data-column-priority={columnPriorities["Initiated By"]}
                className="text-xs"
              >
                {nameOf(row.initiatedBy)}
              </TableCell>
              <TableCell
                data-column-priority={columnPriorities["Transfer Date"]}
                className="dash-mono"
              >
                <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
              </TableCell>
              <TableCell>
                <WorkflowStatus status={row.status} />
              </TableCell>
              <TableCell className="w-px text-right">
                <RecordRowMenu
                  recordCode={code}
                  detailButtonId={detailButtonId}
                  actions={
                    row.status === "PENDING"
                      ? [
                          {
                            label: "Confirm Receipt",
                            icon: PackageCheck,
                            render: (dialog) => (
                              <TransferConfirmation
                                transfer={row}
                                action="complete"
                                dialog={dialog}
                              />
                            ),
                          },
                          {
                            label: "Cancel Transfer",
                            icon: CircleX,
                            variant: "destructive",
                            render: (dialog) => (
                              <TransferConfirmation
                                transfer={row}
                                action="cancel"
                                dialog={dialog}
                              />
                            ),
                          },
                        ]
                      : []
                  }
                />
              </TableCell>
            </>
          );
        }}
      />
      <TransferDetails
        transfer={rows.find((row) => row.id === details.id)}
        close={details.close}
        restoreFocus={details.restoreFocus}
      />
    </div>
  );
}
