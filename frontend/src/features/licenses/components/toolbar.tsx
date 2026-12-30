import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { WorkflowChips, WorkflowFilter } from "@/shared/workflow-ui";
import type { LicenseState } from "../lib/license-status";
import { CreateLicense } from "./form-dialog";

export function LicensesToolbar({
  status,
  statusItems,
  onStatusChange,
  vendor,
  vendors,
  onVendorChange,
  searchInput,
  canManage,
  hasFilters,
  onReset,
}: {
  status: LicenseState | "";
  statusItems: { value: LicenseState | ""; label: string; count?: number }[];
  onStatusChange: (value: LicenseState | "") => void;
  vendor: string;
  vendors: string[];
  onVendorChange: (value: string) => void;
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  canManage: boolean;
  hasFilters: boolean;
  onReset: () => void;
}) {
  const search = useDebouncedSearch(searchInput.value, searchInput.change, searchInput.resetKey);
  return (
    <section aria-label="License filters" data-responsive-filters className="dash-panel @container/filter-bar">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <WorkflowChips
          segmented
          label="License status"
          value={status}
          change={onStatusChange}
          items={statusItems}
        />
        {canManage && (
          <div role="group" aria-label="Table actions" className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11">
            <CreateLicense />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-b-[inherit] border-t bg-muted/30 px-3 py-2 sm:px-4">
        <label data-slot="filter-search" className="relative block w-full min-w-0 flex-[1_1_16rem] sm:max-w-96">
          <span className="sr-only">Search software or vendor</span>
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
            value={search.value}
            onChange={(event) => search.change(event.target.value)}
            placeholder="Search licenses."
          />
        </label>
        <div className="dash-filter-controls flex-[1_1_24rem] @min-[40rem]/filter-bar:justify-end">
          <WorkflowFilter
            label="Filter by vendor"
            fieldLabel="Vendor"
            value={vendor}
            onChange={onVendorChange}
            options={[
              { value: "", label: "All" },
              ...vendors.map((value) => ({ value, label: value })),
            ]}
          />
          <Button
            type="button"
            variant="ghost"
            onClick={onReset}
            disabled={!hasFilters}
            className="shrink-0 whitespace-nowrap max-lg:h-8 max-lg:px-2 max-lg:text-xs pointer-coarse:min-h-11"
          >
            Reset filters
          </Button>
        </div>
      </div>
    </section>
  );
}
