import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { WorkflowChips } from "@/shared/workflow-ui";

export type AssetFilter = "all" | "receipt" | "return" | "maintenance";

export function MyAssetsToolbar({
  showStatuses,
  status,
  statusItems,
  onStatusChange,
  searchInput,
  hasFilters,
  onReset,
}: {
  showStatuses: boolean;
  status: AssetFilter;
  statusItems: { value: AssetFilter; label: string; count?: number }[];
  onStatusChange: (status: AssetFilter) => void;
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  hasFilters: boolean;
  onReset: () => void;
}) {
  const search = useDebouncedSearch(searchInput.value, searchInput.change, searchInput.resetKey);

  return (
    <section aria-label="Asset filters" data-responsive-filters className="dash-panel @container/filter-bar">
      {showStatuses && (
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
          <WorkflowChips
            segmented
            label="Asset status"
            value={status}
            items={statusItems}
            change={onStatusChange}
          />
        </div>
      )}
      <div className={"flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4" +
        (showStatuses ? " rounded-b-[inherit] border-t bg-muted/30" : "")}
      >
        <label data-slot="filter-search" className="relative block w-full min-w-0 flex-[1_1_16rem] sm:max-w-96">
          <span className="sr-only">Search tag, model, or category.</span>
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
            value={search.value}
            onChange={(event) => search.change(event.target.value)}
            placeholder="Search assets."
          />
        </label>
        <div className="dash-filter-controls flex-[1_1_24rem] @min-[40rem]/filter-bar:justify-end">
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
