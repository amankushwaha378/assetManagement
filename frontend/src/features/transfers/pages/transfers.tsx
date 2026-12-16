import { useState } from "react";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { Button } from "@/components/ui/button";
import { TableCell } from "@/components/ui/table";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import {
  RowDetailButton,
  useLinkedRowDetails } from "@/shared/row-action";
import {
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
import { CreateTransfer, option, TransferDetails } from "../components/transfer-actions";
import { nameOf, stamp, formatStatus } from "@/lib/record-format";

const statuses = ["PENDING", "COMPLETED", "CANCELLED"] as const;
const columnPriorities = {
  Asset: "medium",
  Source: "medium",
  "Initiated By": "wide",
  "Transfer Date": "wide",
} as const;

export function Transfers() {
  const list = useTransfers();
  const [status, setStatus] = useState("");
  const [dept, setDept] = useState("");
  const [site, setSite] = useState("");
  const [range, setRange] = useState("");
  const [page, setPage] = useState(1);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const details = useLinkedRowDetails("transfer");
  const rows = list.data ?? [];
  const filter = (setter: (value: string) => void) => (value: string) => { setter(value); setPage(1); };
  const departments = [...new Map(rows.flatMap((row) => [row.fromDepartment, row.toDepartment]).map((value) => [value.id, value])).values()];
  const sites = [...new Map(rows.flatMap((row) => [row.fromLocation, row.toLocation]).map((value) => [value.id, value])).values()];
  const since = range ? Date.now() - Number(range) * 86_400_000 : 0;
  const filtered = rows.filter((row) => (!status || row.status === status) &&
    (!dept || [row.fromDepartment, row.toDepartment].some(({ id }) => String(id) === dept)) &&
    (!site || [row.fromLocation, row.toLocation].some(({ id }) => String(id) === site)) &&
    Date.parse(row.createdAt) >= since &&
    matches(search, `TRF-${row.id}`, row.asset.assetTag, modelOf(row.asset), nameOf(row.initiatedBy), row.transferReason));
  return <div className="grid min-w-0 gap-5">
    <WorkflowHeader compact title="Inventory Transfers" description="Relocate unassigned, available inventory between departments and physical sites with destination receipt confirmation.">
      {list.isSuccess && <CreateTransfer transfers={rows} />}
    </WorkflowHeader>
    <WorkflowFilterBar
      responsive
      label="Filter Transfers"
      chips={
        <WorkflowChips label="Transfer status" value={status} change={filter(setStatus)} items={[
          { value: "", label: "All", count: rows.length }, ...statuses.map((value) => ({ value, label: formatStatus(value), count: rows.filter((row) => row.status === value).length })),
        ]} />
      }
    >
      <WorkflowSearch label="Search transfers…" {...searchInput} />
      <WorkflowFilter label="Department" value={dept} onChange={filter(setDept)} options={[{ value: "", label: "Dept: All" }, ...departments.map(option)]} />
      <WorkflowFilter label="Site" value={site} onChange={filter(setSite)} options={[{ value: "", label: "Site: All" }, ...sites.map(option)]} />
      <WorkflowFilter label="Date range" value={range} onChange={filter(setRange)} options={[{ value: "", label: "Date: All" }, { value: "7", label: "Last 7 Days" }, { value: "30", label: "Last 30 Days" }]} />
    </WorkflowFilterBar>
    <WorkflowTable title={status ? `${formatStatus(status)} Transfers` : "All Inventory Transfers"} unit="transfers"
      rows={filtered} page={page} setPage={setPage} loading={list.isPending} error={list.error} retry={() => void list.refetch()}
      headers={["Transfer ID", "Asset", "Source", "Destination", "Initiated By", "Transfer Date", "Status"]}
      columnPriorities={columnPriorities}
      empty="No transfers match your current filters" emptyAction={<Button variant="outline" size="sm" onClick={() => {
        setDept(""); setSite(""); setStatus(""); resetSearch(); setRange(""); setPage(1);
      }}>Reset Filters</Button>}
      render={(row) => {
        const assetTag = <DetailLink className="font-mono text-xs text-primary hover:underline"
          to={`/inventory/${row.assetId}`}>{row.asset.assetTag}</DetailLink>;
        return <>
          <TableCell>
            <RowDetailButton className="font-mono text-xs whitespace-nowrap" aria-label={`Details for TRF-${row.id}`}
              onClick={(event) => details.open(event, row.id)}>TRF-{row.id}</RowDetailButton>
            <div className="@min-[36rem]/responsive-table:hidden">{assetTag}</div>
          </TableCell>
          <TableCell data-column-priority={columnPriorities.Asset}>
            {assetTag}<p className="text-xs text-muted-foreground">{modelOf(row.asset)}</p>
          </TableCell>
          <TableCell data-column-priority={columnPriorities.Source} className="text-xs">
            {row.fromDepartment.name}<p className="text-muted-foreground">{row.fromLocation.name}</p>
          </TableCell>
          <TableCell className="text-xs">
            {row.toDepartment.name}<p className="text-muted-foreground">{row.toLocation.name}</p>
          </TableCell>
          <TableCell data-column-priority={columnPriorities["Initiated By"]} className="text-xs">
            <UserProfileLink person={row.initiatedBy} />
          </TableCell>
          <TableCell data-column-priority={columnPriorities["Transfer Date"]} className="dash-mono">
            <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
          </TableCell>
          <TableCell><WorkflowStatus status={row.status} /></TableCell>
        </>;
      }} />
    <TransferDetails transfer={rows.find((row) => row.id === details.id)} close={details.close} restoreFocus={details.restoreFocus} />
  </div>;
}
