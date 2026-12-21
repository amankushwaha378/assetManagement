import { DetailLink } from "@/shared/detail-navigation";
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
import { AssetIdentity } from "@/shared/asset-ui";
import { AssetActionDialog,
  InventoryRowActions,
  type InventoryAction } from "@/features/inventory/components/inventory-row-actions";
import { RegisterAsset } from "@/features/inventory/components/register-asset";
import { DashStatus } from "@/shared/stitch-status";
import { defaultTablePageSize,
  TablePagination,
  tablePageSizes } from "@/components/data-table/table-pagination";
import {
  ResetFiltersButton,
  ExportCsvButton,
  WorkflowChips,
  WorkflowFilter,
  WorkflowFilterBar,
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
  { label: "Asset" },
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
  { value: "oldest", label: "Oldest first" },
  { value: "tag_asc", label: "Tag (A–Z)" },
  { value: "tag_desc", label: "Tag (Z–A)" },
  { value: "model_asc", label: "Model (A–Z)" },
  { value: "warranty_asc", label: "Warranty (Soonest)" },
  { value: "warranty_desc", label: "Warranty (Latest)" },
  { value: "status_asc", label: "Status" },
];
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
  const pageSize = tablePageSizes.find((size) => size === requestedSize) ?? defaultTablePageSize;
  const requestedStatus = params.get("status");
  const filters = {
    search: params.get("search") ?? "",
    status: statuses.find(([status]) => status === requestedStatus)?.[0] ?? "",
    condition: params.get("condition") ?? "",
    categoryId: params.get("categoryId") ?? "",
    departmentId: params.get("departmentId") ?? "",
    warranty: params.get("warranty") ?? "",
    sort: params.get("sort") ?? "",
  };
  const hasFilters = Boolean(filters.search.trim() || filters.status || filters.categoryId ||
    filters.condition || filters.departmentId || filters.warranty || filters.sort);
  function resetFilters() {
    setSearchResetKey((key) => key + 1);
    setParams(pageSize === defaultTablePageSize ? {} : { size: String(pageSize) });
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
        description="Search and filter physical assets by model, category, department, and condition." />
      <WorkflowFilterBar responsive label="Inventory filters"
        chips={<WorkflowChips segmented
          label="Filter by asset status"
          value={filters.status}
          change={(value) => change("status", value)}
          items={statuses.map(([value, label, color]) => ({
            value,
            label,
            color,
            count: data ? (value ? data.assets.byStatus[value] ?? 0 : total) : undefined,
          }))}
        />}
        actions={<>
          <ExportCsvButton disabled={!ready} selectedCount={checked} totalCount={count} onExport={async (scope) => {
            const exported = scope === "all" ? await loadRecords<AssetSummary>("/assets", undefined, filters) : selection.selectedRows;
            if (!exported.length) { toast.info("No matching assets to export"); return; }
            downloadInventory(exported);
            toast.success(`Exported ${exported.length} ${exported.length === 1 ? "asset" : "assets"}.`);
          }} />
          <RegisterAsset inventory />
        </>}
        search={<WorkflowSearch
          label="Search inventory by asset tag, serial number, manufacturer, or model"
          placeholder="Search assets"
          value={filters.search}
          change={(value) => change("search", value)}
          resetKey={searchResetKey}
        />}
      >
        <WorkflowFilter label="Category" fieldLabel="Category" value={filters.categoryId}
          onChange={(value) => change("categoryId", value)}
          options={[{ value: "", label: "All" }, ...(catalogs.data?.categories ?? [])]} />
        <WorkflowFilter label="Condition" fieldLabel="Condition" value={filters.condition}
          onChange={(value) => change("condition", value)}
          options={[{ value: "", label: "Any" }, ...choices(...assetConditions)]} />
        <WorkflowFilter label="Department" fieldLabel="Department" value={filters.departmentId}
          onChange={(value) => change("departmentId", value)}
          options={[{ value: "", label: "All" }, ...(catalogs.data?.departments ?? [])]} />
        <WorkflowFilter label="Warranty" fieldLabel="Warranty" value={filters.warranty}
          onChange={(value) => change("warranty", value)}
          options={[{ value: "", label: "All" }, ...warranties]} />
        <WorkflowFilter label="Sort by" fieldLabel="Sort by" value={filters.sort} resetValue={null}
          onChange={(value) => change("sort", value)}
          options={[{ value: "", label: "Newest first" }, ...sorts]} />
        <ResetFiltersButton disabled={!hasFilters} onReset={resetFilters} />
      </WorkflowFilterBar>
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
                      className="cursor-pointer hover:bg-[var(--dash-raised)]"
                      onClick={(event) => {
                        const target = event.target;
                        if (event.defaultPrevented || !(target instanceof Element) || !event.currentTarget.contains(target) ||
                          target.closest("a, button, input, label, [data-inventory-actions]")) return;
                        navigate(`/inventory/${asset.id}`, { state: { openedFromDetailLink: true } });
                      }}
                    >
                      <ExportSelectionCell row={asset} selection={selection} />
                      <TableCell className="py-2.5">
                        <DetailLink to={`/inventory/${asset.id}`} className="block rounded-sm focus-visible:outline-2 focus-visible:outline-ring">
                          <AssetIdentity label={asset.model.modelName} tag={asset.assetTag} />
                        </DetailLink>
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
                          <p className="mt-0.5 text-muted-foreground">
                            Custodian: {asset.assignedTo.name}
                          </p>
                        )}
                      </TableCell>
                      <TableCell data-column-priority="wide" className="py-2.5">
                        <WarrantyCell date={asset.warrantyExpiry} />
                      </TableCell>
                      <TableCell data-inventory-actions="" className="cursor-default py-2.5 text-right">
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
          summary={total !== undefined && count !== total ? `${count} of ${total} assets` : `${count} assets`} disabled={!ready} />
      </section>
      {action && (
        <AssetActionDialog action={action} close={() => setAction(null)} />
      )}
    </div>
  );
}
