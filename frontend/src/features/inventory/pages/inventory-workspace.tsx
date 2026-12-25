import { DetailLink } from "@/shared/detail-navigation";
import {
  columnSort,
  SortHeaderButton,
  type HeaderSort,
} from "@/components/data-table/record-sort";
import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { SearchX } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { inventoryQuery } from "@/features/inventory/api/inventory";
import { errorMessage } from "@/lib/api";
import { assetStatuses, type AssetSummary } from "@/services/assets";
import { downloadCsv } from "@/lib/csv";
import { dashboardMetrics } from "@/features/dashboard/api/dashboard";
import { ErrorState } from "@/components/common/feedback";
import {
  ExportSelectionCell,
  ExportSelectionHeader,
  useExportSelection,
} from "@/components/data-table/export-selection";
import { AssetIdentity } from "@/shared/asset-ui";
import {
  AssetActionDialog,
  InventoryRowActions,
  type InventoryAction,
} from "@/features/inventory/components/inventory-row-actions";
import { RegisterAsset } from "@/features/inventory/components/register-asset";
import {
  InventoryFilterPopover,
  type InventoryFacets,
} from "@/features/inventory/components/inventory-filter-popover";
import { DashStatus } from "@/shared/stitch-status";
import {
  defaultTablePageSize,
  TablePagination,
  tablePageSizes,
} from "@/components/data-table/table-pagination";
import {
  ExportCsvButton,
  ResetFiltersButton,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowHeader,
  WorkflowSearch,
} from "@/shared/workflow-ui";
import { loadRecords } from "@/lib/load-records";
import { formatStatus } from "@/lib/record-format";

const statusColors = {
  AVAILABLE: "var(--dash-available)",
  ASSIGNED: "var(--dash-assigned)",
  UNDER_REPAIR: "var(--dash-warning)",
  RETIRED: "var(--dash-retired)",
  LOST: "var(--dash-lost)",
};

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

function downloadInventory(rows: AssetSummary[]) {
  const columns = [
    "Asset Tag",
    "Serial Number",
    "Manufacturer",
    "Model",
    "Category",
    "Status",
    "Condition",
    "Department",
    "Custodian",
    "Warranty Expiry",
  ];
  downloadCsv("assetflow-inventory.csv", [
    columns,
    ...rows.map((r) => [
      r.assetTag,
      r.serialNumber,
      r.model.manufacturer,
      r.model.modelName,
      r.model.categoryName,
      r.status,
      r.condition,
      r.department,
      r.assignedTo?.name,
      r.warrantyExpiry,
    ]),
  ]);
}

export function InventoryWorkspace() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [action, setAction] = useState<InventoryAction | null>(null);
  const [searchResetKey, setSearchResetKey] = useState(0);
  const metrics = useQuery(dashboardMetrics);
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const requestedSize = Number(params.get("size"));
  const pageSize =
    tablePageSizes.find((size) => size === requestedSize) ??
    defaultTablePageSize;
  const requestedStatus = params.get("status");
  const facets: InventoryFacets = {
    condition: params.get("condition") ?? "",
    categoryId: params.get("categoryId") ?? "",
    departmentId: params.get("departmentId") ?? "",
    warranty: params.get("warranty") ?? "",
  };
  const filters = {
    ...facets,
    status: assetStatuses.find((status) => status === requestedStatus) ?? "",
    search: params.get("search") ?? "",
    sort: params.get("sort") ?? "",
  };
  const hasFilters = Boolean(
    filters.search.trim() ||
    filters.status ||
    filters.categoryId ||
    filters.condition ||
    filters.departmentId ||
    filters.warranty ||
    filters.sort,
  );
  function resetFilters() {
    setSearchResetKey((key) => key + 1);
    setParams(
      pageSize === defaultTablePageSize ? {} : { size: String(pageSize) },
    );
  }
  function applyFilters(draft: InventoryFacets) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("page");
      for (const [key, value] of Object.entries(draft)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    });
  }
  function change(key: string, value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (key !== "page") next.delete("page");
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: key === "search" },
    );
  }
  const sort = {
    value: filters.sort,
    onChange: (value: string) => change("sort", value),
  };
  const sortHeaders: Partial<Record<string, HeaderSort>> = {
    Asset: columnSort(sort, "model_asc", "model_desc"),
    Status: columnSort(sort, "status_asc", "status_desc"),
    "Warranty Status": columnSort(sort, "warranty_asc", "warranty_desc"),
    "Added Date": columnSort(sort, "oldest", ""),
  };
  const tagSort = columnSort(sort, "tag_asc", "tag_desc");
  const result = useQuery({
    ...inventoryQuery(filters, page, pageSize),
    placeholderData: keepPreviousData,
  });
  const loading = result.isPending || result.isPlaceholderData;
  const ready = result.isSuccess && !result.isPlaceholderData;
  const rows = ready ? result.data.data : [];
  const count = result.data?.meta?.total ?? result.data?.data.length ?? 0;
  const totalPages = Math.max(1, result.data?.meta?.totalPages ?? 1);
  const selection = useExportSelection(
    rows,
    (asset) => asset.assetTag,
    JSON.stringify([filters, page, pageSize]),
  );
  const checked = selection.selectedRows.length;
  useEffect(() => {
    if (!ready || page <= totalPages) return;
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("page", String(totalPages));
        return next;
      },
      { replace: true },
    );
  }, [page, ready, setParams, totalPages]);

  const assetMetrics = metrics.data?.data.assets;
  const total = assetMetrics?.totalCount;
  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowHeader
        compact
        title="Asset Inventory"
        description="Search and filter physical assets by model, category, department, and condition."
      />
      <WorkflowFilterBar
        responsive
        label="Inventory filters"
        chips={
          <WorkflowChips
            segmented
            label="Filter by asset status"
            value={filters.status}
            change={(value) => change("status", value)}
            items={[
              { value: "", label: "All Assets", count: total },
              ...assetStatuses.map((value) => ({
                value,
                label: formatStatus(value),
                color: statusColors[value],
                count: assetMetrics
                  ? (assetMetrics.byStatus[value] ?? 0)
                  : undefined,
              })),
            ]}
          />
        }
        actions={
          <>
            <ExportCsvButton
              disabled={!ready}
              selectedCount={checked}
              totalCount={count}
              onExport={async (scope) => {
                const exported =
                  scope === "all"
                    ? await loadRecords<AssetSummary>(
                        "/assets",
                        undefined,
                        filters,
                      )
                    : selection.selectedRows;
                if (!exported.length) {
                  toast.info("No matching assets to export");
                  return;
                }
                downloadInventory(exported);
                toast.success(
                  `Exported ${exported.length} ${exported.length === 1 ? "asset" : "assets"}.`,
                );
              }}
            />
            <RegisterAsset inventory />
          </>
        }
        search={
          <WorkflowSearch
            label="Search inventory by asset tag, serial number, manufacturer, or model"
            placeholder="Search assets"
            value={filters.search}
            change={(value) => change("search", value)}
            resetKey={searchResetKey}
          />
        }
      >
        <InventoryFilterPopover filters={facets} onApply={applyFilters} />
        <ResetFiltersButton disabled={!hasFilters} onReset={resetFilters} />
      </WorkflowFilterBar>
      <section
        className="dash-panel overflow-hidden"
        aria-label="Inventory Asset Grid"
      >
        {result.isError ? (
          <div className="p-4">
            <ErrorState
              message={errorMessage(result.error)}
              retry={() => void result.refetch()}
            />
          </div>
        ) : (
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
                        <InventoryRowActions asset={asset} choose={setAction} />
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        )}
        <TablePagination
          compact
          label="Inventory"
          page={page}
          pages={totalPages}
          onPage={(next) => change("page", String(next))}
          pageSize={pageSize}
          onPageSize={(size) =>
            change("size", size === defaultTablePageSize ? "" : String(size))
          }
          summary={
            total !== undefined && count !== total
              ? `${count} of ${total} assets`
              : `${count} assets`
          }
          disabled={!ready}
        />
      </section>
      {action && (
        <AssetActionDialog action={action} close={() => setAction(null)} />
      )}
    </div>
  );
}
