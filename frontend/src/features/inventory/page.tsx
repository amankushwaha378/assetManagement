import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useExportSelection } from "@/hooks/use-export-selection";
import {
  defaultTablePageSize,
  tablePageSizes,
} from "@/components/data-table/table-pagination";
import { useDashboardMetrics } from "@/hooks/useDashboard";
import { errorMessage } from "@/lib/api";
import { assetStatuses, type AssetSummary } from "@/lib/asset-records";
import { downloadCsv } from "@/lib/csv";
import { useInventory } from "@/hooks/use-inventory";
import type { InventoryFacets } from "./lib/inventory.types";
import { loadInventoryExport } from "@/services/inventory.service";
import { AssetActionDialog } from "./components/form-dialog";
import type { InventoryAction } from "./components/row-actions";
import { InventoryTable } from "./components/table";
import { InventoryToolbar } from "./components/toolbar";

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

  async function exportInventory(scope: "selected" | "all") {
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
  }

  const assetMetrics = metrics.data?.data.assets;
  const total = assetMetrics?.totalCount;
  return (
    <div className="grid min-w-0 gap-4">
      <h1 className="sr-only">Asset Inventory</h1>
      <InventoryToolbar
        status={filters.status}
        search={filters.search}
        facets={facets}
        hasFilters={hasFilters}
        searchResetKey={searchResetKey}
        ready={ready}
        total={total}
        statusCounts={assetMetrics?.byStatus}
        count={count}
        selectedCount={selection.selectedRows.length}
        onStatusChange={(value) => change("status", value)}
        onSearch={(value) => change("search", value)}
        onApplyFilters={applyFilters}
        onReset={resetFilters}
        onExport={exportInventory}
      />
      <InventoryTable
        rows={rows}
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        summary={
          total !== undefined && count !== total
            ? `${count} of ${total} assets`
            : `${count} assets`
        }
        ready={ready}
        loading={loading}
        error={
          result.isError
            ? {
                message: errorMessage(result.error),
                retry: () => void result.refetch(),
              }
            : undefined
        }
        selection={selection}
        sort={filters.sort}
        onSort={(value) => change("sort", value)}
        onPage={(next) => change("page", String(next))}
        onPageSize={(size) =>
          change("size", size === defaultTablePageSize ? "" : String(size))
        }
        choose={setAction}
      />
      {action && (
        <AssetActionDialog action={action} close={() => setAction(null)} />
      )}
    </div>
  );
}
