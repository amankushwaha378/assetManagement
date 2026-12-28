import { SearchX } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ExportSelectionCell, ExportSelectionHeader, type ExportSelection } from "@/components/data-table/export-selection";
import { SortHeaderButton, type HeaderSort } from "@/components/data-table/record-sort";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatStatus } from "@/lib/record-format";
import type { AssetSummary } from "@/lib/asset-records";
import { AssetIdentity } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { DashStatus } from "@/shared/stitch-status";
import { InventoryRowActions, type InventoryAction } from "./inventory-row-actions";

const inventoryColumns = [
  { label: "Asset" },
  { label: "Category", priority: "medium" },
  { label: "Status" },
  { label: "Condition", priority: "medium" },
  { label: "Department", priority: "wide" },
  { label: "Warranty Status", priority: "wide" },
  { label: "Added Date", priority: "wide" },
  { label: "Actions" },
] as const;
const tone: Record<
  string,
  "positive" | "info" | "warning" | "danger" | "neutral"
> = {
  AVAILABLE: "positive",
  ASSIGNED: "info",
  UNDER_REPAIR: "warning",
  RETIRED: "neutral",
  LOST: "danger",
  NEW: "positive",
  GOOD: "positive",
  FAIR: "warning",
  DAMAGED: "danger",
  NON_FUNCTIONAL: "danger",
};

function WarrantyCell({ date }: { date: string | null }) {
  if (!date) return <span className="dash-mono">None</span>;
  const today = Date.parse(new Date().toISOString().slice(0, 10));
  const days = (Date.parse(date) - today) / 86_400_000;
  return (
    <div
      className="grid"
      style={{
        color:
          days < 0
            ? "var(--dash-lost)"
            : days <= 90
              ? "var(--dash-warning)"
              : "var(--muted-foreground)",
      }}
    >
      <time dateTime={date} className="font-mono text-[11px]">
        {date}
      </time>
      <span className="text-[11px]">
        {days < 0 ? "Expired" : days <= 90 ? "Expiring ≤90d" : "Active"}
      </span>
    </div>
  );
}

export function InventoryTable({
  rows, page, pageSize, ready, loading, selection, sortHeaders, tagSort, choose,
}: {
  rows: AssetSummary[];
  page: number;
  pageSize: number;
  ready: boolean;
  loading: boolean;
  selection: ExportSelection<AssetSummary>;
  sortHeaders: Partial<Record<string, HeaderSort>>;
  tagSort: HeaderSort;
  choose: (action: InventoryAction) => void;
}) {
  const navigate = useNavigate();
  return (
    <Table
      data-trailing-actions
      responsive
      aria-busy={loading}
      scrollLabel="Inventory rows"
      scrollKey={`${page}:${pageSize}`}
      empty={
        ready && !rows.length ? (
          <>
            <SearchX
              className="size-7 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="dash-title">No matching assets found</p>
            <p className="text-xs text-muted-foreground">
              Try clearing the search or resetting the active filters.
            </p>
          </>
        ) : undefined
      }
    >
      <TableHeader>
        <TableRow>
          <ExportSelectionHeader
            rows={rows}
            selection={selection}
            disabled={loading}
          />
          {inventoryColumns.map((column) => {
            const headerSort = sortHeaders[column.label];
            return (
              <TableHead
                key={column.label}
                scope="col"
                aria-sort={
                  headerSort?.direction ??
                  (column.label === "Asset"
                    ? tagSort.direction
                    : undefined)
                }
                data-column-priority={
                  "priority" in column ? column.priority : undefined
                }
                className={
                  column.label === "Actions" ? "text-right" : undefined
                }
              >
                {headerSort ? (
                  <SortHeaderButton sort={headerSort}>
                    {column.label}
                  </SortHeaderButton>
                ) : (
                  column.label
                )}
                {column.label === "Asset" && (
                  <span className="ml-2 inline-flex border-l pl-2">
                    <SortHeaderButton sort={tagSort}>
                      Tag
                    </SortHeaderButton>
                  </span>
                )}
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {loading
          ? Array.from({ length: Math.min(pageSize, 8) }, (_, i) => (
              <TableRow key={i}>
                <TableCell
                  colSpan={inventoryColumns.length + 1}
                  className="px-4 py-3"
                >
                  <Skeleton className="h-6 w-full" />
                </TableCell>
              </TableRow>
            ))
          : rows.map((asset) => (
              <TableRow
                key={asset.id}
                data-state={
                  selection.isSelected(asset) ? "selected" : undefined
                }
                className="cursor-pointer hover:bg-[var(--dash-raised)]"
                onClick={(event) => {
                  const target = event.target;
                  if (
                    event.defaultPrevented ||
                    !(target instanceof Element) ||
                    !event.currentTarget.contains(target) ||
                    target.closest(
                      "a, button, input, label, [data-inventory-actions]",
                    )
                  )
                    return;
                  navigate(`/inventory/${asset.id}`, {
                    state: { openedFromDetailLink: true },
                  });
                }}
              >
                <ExportSelectionCell row={asset} selection={selection} />
                <TableCell className="py-2.5">
                  <DetailLink
                    to={`/inventory/${asset.id}`}
                    className="block rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <AssetIdentity
                      label={asset.model.modelName}
                      tag={asset.assetTag}
                    />
                  </DetailLink>
                </TableCell>
                <TableCell
                  data-column-priority="medium"
                  className="py-2.5 text-xs text-muted-foreground"
                >
                  {asset.model.categoryName}
                </TableCell>
                <TableCell className="py-2.5">
                  <DashStatus
                    label={formatStatus(asset.status)}
                    tone={tone[asset.status] ?? "neutral"}
                  />
                </TableCell>
                <TableCell
                  data-column-priority="medium"
                  className="py-2.5"
                >
                  <DashStatus
                    label={formatStatus(asset.condition)}
                    tone={tone[asset.condition] ?? "neutral"}
                  />
                </TableCell>
                <TableCell
                  data-column-priority="wide"
                  className="py-2.5 text-xs"
                >
                  {asset.department ?? "—"}
                  {asset.assignedTo && (
                    <p className="mt-0.5 text-muted-foreground">
                      Custodian: {asset.assignedTo.name}
                    </p>
                  )}
                </TableCell>
                <TableCell data-column-priority="wide" className="py-2.5">
                  <WarrantyCell date={asset.warrantyExpiry} />
                </TableCell>
                <TableCell
                  data-column-priority="wide"
                  className="dash-mono py-2.5"
                >
                  {asset.createdAt ? (
                    <time dateTime={asset.createdAt}>
                      {asset.createdAt.slice(0, 10)}
                    </time>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell
                  data-inventory-actions=""
                  className="cursor-default py-2.5 text-right"
                >
                  <InventoryRowActions asset={asset} choose={choose} />
                </TableCell>
              </TableRow>
            ))}
      </TableBody>
    </Table>
  );
}
