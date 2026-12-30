import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { WorkflowChips, WorkflowFilter } from "@/shared/workflow-ui";
import type { Transfer } from "../lib/transfers.types";
import { CreateTransferDialog } from "./form-dialog";

export function TransfersToolbar({
  rows,
  ready,
  status,
  statusItems,
  onStatusChange,
  department,
  departments,
  onDepartmentChange,
  range,
  onRangeChange,
  searchInput,
  filtersApplied,
  onReset,
}: {
  rows: Transfer[];
  ready: boolean;
  status: Transfer["status"] | "";
  statusItems: { value: Transfer["status"] | ""; label: string; count: number }[];
  onStatusChange: (value: Transfer["status"] | "") => void;
  department: string;
  departments: Transfer["fromDepartment"][];
  onDepartmentChange: (value: string) => void;
  range: string;
  onRangeChange: (value: string) => void;
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  filtersApplied: boolean;
  onReset: () => void;
}) {
  const search = useDebouncedSearch(searchInput.value, searchInput.change, searchInput.resetKey);

  return (
    <section aria-label="Filter Transfers" data-responsive-filters className="dash-panel @container/filter-bar">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <WorkflowChips
          segmented
          label="Transfer status"
          value={status}
          change={onStatusChange}
          items={statusItems}
        />
        <div role="group" aria-label="Table actions" className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11">
          {ready && <CreateTransferDialog transfers={rows} />}
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-b-[inherit] border-t bg-muted/30 px-3 py-2 sm:px-4">
        <label data-slot="filter-search" className="relative block w-full min-w-0 flex-[1_1_16rem] sm:max-w-96">
          <span className="sr-only">Search transfers.</span>
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
            value={search.value}
            onChange={(event) => search.change(event.target.value)}
            placeholder="Search transfers."
          />
        </label>
        <div className="dash-filter-controls flex-[1_1_24rem] @min-[40rem]/filter-bar:justify-end">
          <WorkflowFilter
            label="Department"
            value={department}
            onChange={onDepartmentChange}
            options={[
              { value: "", label: "All" },
              ...departments.map(({ id, name }) => ({ value: String(id), label: name })),
            ]}
          />
          <WorkflowFilter
            label="Date range"
            value={range}
            onChange={onRangeChange}
            options={[
              { value: "", label: "All" },
              { value: "7", label: "Last 7 Days" },
              { value: "30", label: "Last 30 Days" },
            ]}
          />
          <Button
            type="button"
            variant="ghost"
            onClick={onReset}
            disabled={!filtersApplied}
            className="shrink-0 whitespace-nowrap max-lg:h-8 max-lg:px-2 max-lg:text-xs pointer-coarse:min-h-11"
          >
            Reset filters
          </Button>
        </div>
      </div>
    </section>
  );
}
