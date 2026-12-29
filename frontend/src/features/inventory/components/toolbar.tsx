import { ChevronDown, Download, ListChecks, LoaderCircle, Rows3, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { errorMessage } from "@/lib/api";
import { assetStatuses } from "@/lib/asset-records";
import { formatStatus } from "@/lib/record-format";
import { RegisterAsset } from "./register-asset/dialog";
import type { InventoryFacets } from "../lib/inventory.types";
import { InventoryFilters } from "./filters";

const statusColors = {
  AVAILABLE: "var(--dash-available)",
  ASSIGNED: "var(--dash-assigned)",
  UNDER_REPAIR: "var(--dash-warning)",
  RETIRED: "var(--dash-retired)",
  LOST: "var(--dash-lost)",
};

export function InventoryToolbar({
  status,
  search,
  facets,
  hasFilters,
  searchResetKey,
  ready,
  total,
  statusCounts,
  count,
  selectedCount,
  onStatusChange,
  onSearch,
  onApplyFilters,
  onReset,
  onExport,
}: {
  status: string;
  search: string;
  facets: InventoryFacets;
  hasFilters: boolean;
  searchResetKey: number;
  ready: boolean;
  total?: number;
  statusCounts?: Record<string, number>;
  count: number;
  selectedCount: number;
  onStatusChange: (value: string) => void;
  onSearch: (value: string) => void;
  onApplyFilters: (draft: InventoryFacets) => void;
  onReset: () => void;
  onExport: (scope: "selected" | "all") => Promise<void>;
}) {
  const searchInput = useDebouncedSearch(search, onSearch, searchResetKey);
  const [exporting, setExporting] = useState(false);
  const statuses = [
    { value: "", label: "All Assets", count: total, color: undefined },
    ...assetStatuses.map((value) => ({
      value,
      label: formatStatus(value),
      color: statusColors[value],
      count: statusCounts ? (statusCounts[value] ?? 0) : undefined,
    })),
  ];

  async function exportRows(scope: "selected" | "all") {
    setExporting(true);
    try {
      await onExport(scope);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setExporting(false);
    }
  }

  return (
    <section aria-label="Inventory filters" data-responsive-filters className="dash-panel @container/filter-bar">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <div role="group" aria-label="Filter by asset status" className="flex min-w-0 flex-wrap gap-0.5 rounded-md border bg-muted/60 p-0.5">
          {statuses.map(({ value, label, count: statusCount, color }) => (
            <Button
              key={value}
              type="button"
              variant="ghost"
              aria-pressed={status === value}
              className="text-xs text-muted-foreground aria-pressed:border-border aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs pointer-coarse:min-h-11"
              onClick={() => onStatusChange(value)}
            >
              {color && <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: color }} />}
              {label}
              {statusCount !== undefined && (
                <span className="font-mono text-[11px] font-normal tabular-nums">{statusCount.toLocaleString()}</span>
              )}
            </Button>
          ))}
        </div>
        <div role="group" aria-label="Inventory actions" className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" disabled={!ready || !count || exporting}>
                {exporting ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : <Download data-icon="inline-start" aria-hidden="true" />}
                {exporting ? "Exporting…" : selectedCount ? `Export CSV (${selectedCount})` : "Export CSV"}
                {!exporting && <ChevronDown data-icon="inline-end" className="opacity-60" aria-hidden="true" />}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={6} className="w-60 max-w-(--radix-dropdown-menu-content-available-width)">
              <DropdownMenuItem disabled={!selectedCount} onSelect={() => void exportRows("selected")}>
                <ListChecks aria-hidden="true" /> Selected rows
                <Badge variant="neutral" className="ms-auto tabular-nums">{selectedCount.toLocaleString()}</Badge>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void exportRows("all")}>
                <Rows3 aria-hidden="true" /> All matching rows
                <Badge variant="neutral" className="ms-auto tabular-nums">{count.toLocaleString()}</Badge>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <RegisterAsset inventory />
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-b-[inherit] border-t bg-muted/30 px-3 py-2 sm:px-4">
        <label data-slot="filter-search" className="relative block min-w-0 flex-[1_1_16rem] sm:max-w-96">
          <span className="sr-only">Search inventory by asset tag, serial number, manufacturer, or model</span>
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
            placeholder="Search assets"
            value={searchInput.value}
            onChange={(event) => searchInput.change(event.target.value)}
          />
        </label>
        <div className="dash-filter-controls flex-[1_1_24rem] @min-[40rem]/filter-bar:justify-end">
          <InventoryFilters filters={facets} onApply={onApplyFilters} />
          <Button type="button" variant="ghost" disabled={!hasFilters} onClick={onReset}>Reset filters</Button>
        </div>
      </div>
    </section>
  );
}
