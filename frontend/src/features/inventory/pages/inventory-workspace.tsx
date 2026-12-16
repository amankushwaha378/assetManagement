import {
  DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useEffect,
  useId,
  useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { SearchX,
  SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePanelHeader,
  TableRow,
  } from "@/components/ui/table";
import { inventoryFacetsQuery,
  inventoryQuery } from "@/features/inventory/api/inventory";
import { errorMessage } from "@/lib/api";
import { assetConditions,
  type AssetSummary } from "@/services/assets";
import { downloadCsv } from "@/lib/csv";
import { dashboardMetrics } from "@/features/dashboard/api/dashboard";
import {
  ErrorState } from "@/components/common/feedback";
import { ExportSelectionCell,
  ExportSelectionHeader,
  useExportSelection } from "@/components/data-table/export-selection";
import { choices } from "@/shared/record-action";
import { AssetActionDialog,
  InventoryRowActions,
  type InventoryAction } from "@/features/inventory/components/inventory-row-actions";
import { RegisterAsset } from "@/features/inventory/components/register-asset";
import { DashStatus } from "@/shared/stitch-status";
import { defaultTablePageSize,
  TablePagination,
  tablePageSizes } from "@/components/data-table/table-pagination";
import {
  ExportCsvButton,
  WorkflowChips,
  WorkflowFilter,
  WorkflowHeader,
  WorkflowSearch,
} from "@/shared/workflow-ui";
import { loadRecords } from "@/lib/load-records";
import { formatStatus } from "@/lib/record-format";

const statuses = [
  ["", "All Assets", ""],
  ["AVAILABLE", "Available", "var(--dash-available)"],
  ["ASSIGNED", "Assigned", "var(--dash-assigned)"],
  ["UNDER_REPAIR", "Under Repair", "var(--dash-warning)"],
  ["RETIRED", "Retired", "var(--dash-retired)"],
  ["LOST", "Lost", "var(--dash-lost)"],
] as const;
const inventoryColumns = [
  { label: "Asset Tag" },
  { label: "Category", priority: "medium" },
  { label: "Status" },
  { label: "Condition", priority: "medium" },
  { label: "Department", priority: "wide" },
  { label: "Warranty Status", priority: "wide" },
  { label: "Actions" },
] as const;
const warranties = [
  { value: "ACTIVE", label: "Active (>90d)" },
  { value: "EXPIRING_SOON", label: "Expiring (≤90d)" },
  { value: "EXPIRED", label: "Expired" },
  { value: "NONE", label: "None" },
];
const sorts = [
  { value: "tag_asc", label: "Tag (A–Z)" },
  { value: "tag_desc", label: "Tag (Z–A)" },
  { value: "model_asc", label: "Model (A–Z)" },
  { value: "warranty_asc", label: "Warranty (Soonest)" },
  { value: "warranty_desc", label: "Warranty (Latest)" },
  { value: "status_asc", label: "Status" },
];
interface Option {
  value: string;
  label: string;
}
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

function Filter({
  label,
  value,
  options,
  change,
  emptyLabel,
}: {
  label: string;
  value: string;
  options: readonly Option[];
  change: (value: string) => void;
  emptyLabel?: string;
}) {
  return (
    <label className="grid min-w-0 gap-1.5 [&>[data-slot=workflow-filter]]:w-full [&>[data-slot=workflow-filter]]:pointer-coarse:h-11">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <WorkflowFilter
        label={label}
        value={value}
        onChange={change}
        options={emptyLabel ? [{ value: "", label: emptyLabel }, ...options] : options}
      />
    </label>
  );
}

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
    "Location",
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
      r.location,
      r.assignedTo?.name,
      r.warrantyExpiry,
    ]),
  ]);
}

export function InventoryWorkspace() {
  const [params, setParams] = useSearchParams();
  const [action, setAction] = useState<InventoryAction | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchResetKey, setSearchResetKey] = useState(0);
  const filterPanelId = useId();
  const metrics = useQuery(dashboardMetrics);
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const requestedSize = Number(params.get("size"));
  const pageSize = tablePageSizes.find((size) => size === requestedSize) ?? defaultTablePageSize;
  const requestedStatus = params.get("status");
  const filters = {
    search: params.get("search") ?? "",
    status: statuses.find(([status]) => status === requestedStatus)?.[0] ?? "",
    condition: params.get("condition") ?? "",
    categoryId: params.get("categoryId") ?? "",
    departmentId: params.get("departmentId") ?? "",
    locationId: params.get("locationId") ?? "",
    warranty: params.get("warranty") ?? "",
    sort: params.get("sort") || "tag_asc",
  };
  const activeOptions = [filters.categoryId, filters.condition, filters.departmentId, filters.locationId, filters.warranty, filters.sort !== "tag_asc"]
    .filter(Boolean).length;
  const hasFilters = Boolean(filters.search || filters.status || activeOptions);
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
  const result = useQuery({ ...inventoryQuery(filters, page, pageSize), placeholderData: keepPreviousData });
  const catalogs = useQuery(inventoryFacetsQuery);
  const loading = result.isPending || result.isPlaceholderData;
  const ready = result.isSuccess && !result.isPlaceholderData;
  const rows = ready ? result.data.data : [];
  const count = result.data?.meta?.total ?? result.data?.data.length ?? 0;
  const totalPages = Math.max(1, result.data?.meta?.totalPages ?? 1);
  const selection = useExportSelection(rows, (asset) => asset.assetTag, JSON.stringify([filters, page, pageSize]));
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

  const data = metrics.data?.data;
  const total = data?.assets.totalCount;
  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowHeader compact title="Asset Inventory"
        description="Search, filter, and inspect tracked physical assets joined across models, categories, departments, and locations.">
        <ExportCsvButton disabled={!ready} selectedCount={checked} totalCount={count} onExport={async (scope) => {
          const exported = scope === "all" ? await loadRecords<AssetSummary>("/assets", undefined, filters) : selection.selectedRows;
          if (!exported.length) { toast.info("No matching assets to export"); return; }
          downloadInventory(exported);
          toast.success(`Exported ${exported.length} ${exported.length === 1 ? "asset" : "assets"}.`);
        }} />
        <RegisterAsset inventory />
      </WorkflowHeader>
      <section data-responsive-filters aria-label="Inventory filters" className="dash-panel @container/inventory-filters">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-2 py-2 lg:gap-y-3 lg:px-4 lg:py-3">
          <WorkflowChips
            label="Filter by asset status"
            value={filters.status}
            change={(value) => change("status", value)}
            items={statuses.map(([value, label, color]) => ({
              value,
              label,
              color,
              count: data ? (value ? data.assets.byStatus[value] ?? 0 : total) : "—",
            }))}
          />
          <div className="flex min-w-0 flex-[1_1_19rem] items-center gap-1.5 @lg/inventory-filters:max-w-sm lg:gap-2">
            <div className="min-w-0 flex-1 [&_[data-slot=filter-search]]:w-full">
              <WorkflowSearch
                label="Search inventory by asset tag, serial number, manufacturer, or model"
                placeholder="Search assets"
                value={filters.search}
                change={(value) => change("search", value)}
                resetKey={searchResetKey}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              aria-expanded={filtersOpen}
              aria-controls={filterPanelId}
              onClick={() => setFiltersOpen((open) => !open)}
              className="rounded-sm text-xs max-lg:h-8 max-lg:px-1.5 pointer-coarse:lg:h-11"
            >
              <SlidersHorizontal data-icon="inline-start" aria-hidden="true" />
              Filters &amp; sort
              {activeOptions > 0 && (
                <span className="rounded-sm bg-accent px-1.5 font-mono text-[11px] text-accent-foreground">
                  {activeOptions}<span className="sr-only"> active options</span>
                </span>
              )}
            </Button>
          </div>
        </div>
        <div id={filterPanelId} hidden={!filtersOpen} className="rounded-b-md border-t bg-[var(--dash-inset)] px-2 py-2 lg:px-4 lg:py-3">
          <div className="grid gap-x-4 gap-y-3 @sm/inventory-filters:grid-cols-2 @2xl/inventory-filters:grid-cols-3">
            <Filter label="Category" emptyLabel="All categories" value={filters.categoryId}
              options={catalogs.data?.categories ?? []} change={(value) => change("categoryId", value)} />
            <Filter label="Condition" emptyLabel="Any condition" value={filters.condition}
              options={choices(...assetConditions)} change={(value) => change("condition", value)} />
            <Filter label="Department" emptyLabel="All departments" value={filters.departmentId}
              options={catalogs.data?.departments ?? []} change={(value) => change("departmentId", value)} />
            <Filter label="Location" emptyLabel="All locations" value={filters.locationId}
              options={catalogs.data?.locations ?? []} change={(value) => change("locationId", value)} />
            <Filter label="Warranty" emptyLabel="All warranties" value={filters.warranty}
              options={warranties} change={(value) => change("warranty", value)} />
            <Filter label="Sort by" value={filters.sort} options={sorts}
              change={(value) => change("sort", value)} />
          </div>
          <div className="mt-2 flex justify-end">
            <Button
              type="button"
              variant="ghost"
              disabled={!hasFilters}
              onClick={() => {
                if (!filters.search) setSearchResetKey((key) => key + 1);
                setParams(pageSize === defaultTablePageSize ? {} : { size: String(pageSize) });
              }}
              className="text-xs pointer-coarse:h-11"
            >
              Clear all filters
            </Button>
          </div>
        </div>
      </section>
      {catalogs.isError && (
        <ErrorState
          message={errorMessage(catalogs.error)}
          retry={() => void catalogs.refetch()}
        />
      )}
      <section
        className="dash-panel overflow-hidden"
        aria-label="Inventory Asset Grid"
      >
        <TablePanelHeader title="Tracked Assets">
            {checked > 0 && (
              <DashStatus label={`${checked} selected`} tone="info" />
            )}
            <span className="dash-mono" aria-live="polite">
              {loading
                ? "Loading assets…"
                : <span className="hidden lg:inline">{`Showing ${rows.length} of ${count}${total !== undefined && count !== total ? ` filtered (${total} total)` : " assets"}`}</span>}
            </span>
        </TablePanelHeader>
        {result.isError ? (
          <div className="p-4">
            <ErrorState
              message={errorMessage(result.error)}
              retry={() => void result.refetch()}
            />
          </div>
        ) : (
          <Table responsive aria-busy={loading}
            scrollLabel="Inventory rows" scrollKey={`${page}:${pageSize}`}
            empty={ready && !rows.length ? <>
              <SearchX className="size-7 text-muted-foreground" aria-hidden="true" />
              <p className="dash-title">No matching assets found</p>
              <p className="text-xs text-muted-foreground">Try clearing the search or resetting the active filters.</p>
            </> : undefined}>
            <TableHeader>
              <TableRow>
                <ExportSelectionHeader rows={rows} selection={selection} disabled={loading} />
                {inventoryColumns.map((column) => (
                  <TableHead
                    key={column.label}
                    scope="col"
                    data-column-priority={"priority" in column ? column.priority : undefined}
                    className={column.label === "Actions" ? "text-right" : undefined}
                  >
                    {column.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading
                ? Array.from({ length: Math.min(pageSize, 8) }, (_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={8} className="px-4 py-3">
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
                      className="hover:bg-[var(--dash-raised)]"
                    >
                      <ExportSelectionCell row={asset} selection={selection} />
                      <TableCell className="py-2.5">
                        <DetailLink
                          to={String(asset.id)}
                          data-row-action=""
                          className="font-mono text-[13px] text-primary hover:underline"
                        >
                          {asset.assetTag}
                        </DetailLink>
                        <p data-asset-serial className="dash-mono" title={asset.serialNumber}>{asset.serialNumber}</p>
                      </TableCell>
                      <TableCell data-column-priority="medium" className="py-2.5 text-xs text-muted-foreground">
                        {asset.model.categoryName}
                      </TableCell>
                      <TableCell className="py-2.5">
                        <DashStatus
                          label={formatStatus(asset.status)}
                          tone={tone[asset.status] ?? "neutral"}
                        />
                      </TableCell>
                      <TableCell data-column-priority="medium" className="py-2.5">
                        <DashStatus
                          label={formatStatus(asset.condition)}
                          tone={tone[asset.condition] ?? "neutral"}
                        />
                      </TableCell>
                      <TableCell data-column-priority="wide" className="py-2.5 text-xs">
                        {asset.department ?? "—"}
                        {asset.assignedTo && (
                          <p className="mt-0.5 text-primary">
                            Custodian: <UserProfileLink userId={asset.assignedTo.id} label={asset.assignedTo.name} />
                          </p>
                        )}
                      </TableCell>
                      <TableCell data-column-priority="wide" className="py-2.5">
                        <WarrantyCell date={asset.warrantyExpiry} />
                      </TableCell>
                      <TableCell className="py-2.5 text-right">
                        <InventoryRowActions asset={asset} choose={setAction} />
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        )}
        <TablePagination compact label="Inventory" page={page} pages={totalPages}
          onPage={(next) => change("page", String(next))}
          pageSize={pageSize} onPageSize={(size) => change("size", size === defaultTablePageSize ? "" : String(size))}
          summary={`${count} assets`} disabled={!ready} />
      </section>
      {action && (
        <AssetActionDialog action={action} close={() => setAction(null)} />
      )}
    </div>
  );
}
