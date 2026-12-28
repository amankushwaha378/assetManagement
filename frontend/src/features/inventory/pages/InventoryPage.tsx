import {
  columnSort,
  type HeaderSort,
} from "@/components/data-table/record-sort";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useDashboardMetrics } from "@/features/dashboard";
import { useInventory } from "../hooks/useInventory";
import type { InventoryFacets } from "../lib/inventory.types";
import { loadInventoryExport } from "../services/inventory.service";
import { errorMessage } from "@/lib/api";
import { assetStatuses, type AssetSummary } from "@/lib/asset-records";
import { downloadCsv } from "@/lib/csv";
import { ErrorState } from "@/components/common/feedback";
import { useExportSelection } from "@/components/data-table/export-selection";
import {
  AssetActionDialog,
  type InventoryAction,
} from "../components/inventory-row-actions";
import { InventoryTable } from "../components/InventoryTable";
import { RegisterAsset } from "../components/register-asset";
import { InventoryFilterPopover } from "../components/inventory-filter-popover";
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
import { formatStatus } from "@/lib/record-format";

const statusColors = {
  AVAILABLE: "var(--dash-available)",
  ASSIGNED: "var(--dash-assigned)",
  UNDER_REPAIR: "var(--dash-warning)",
  RETIRED: "var(--dash-retired)",
  LOST: "var(--dash-lost)",
};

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

export default function InventoryPage() {
  const [params, setParams] = useSearchParams();
  const [action, setAction] = useState<InventoryAction | null>(null);
  const [searchResetKey, setSearchResetKey] = useState(0);
  const metrics = useDashboardMetrics();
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
  const result = useInventory(filters, page, pageSize);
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
                    ? await loadInventoryExport(filters)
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
          <InventoryTable
            rows={rows}
            page={page}
            pageSize={pageSize}
            ready={ready}
            loading={loading}
            selection={selection}
            sortHeaders={sortHeaders}
            tagSort={tagSort}
            choose={setAction}
          />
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
