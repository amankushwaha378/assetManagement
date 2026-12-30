import { Search } from "lucide-react";
import type { Choice } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { WorkflowChips, WorkflowFilter } from "@/shared/workflow-ui";
import { ReportIncident } from "./form-dialog";

const reportTypes = [
  { value: "", label: "All Reports" },
  { value: "DAMAGE", label: "Damage" },
  { value: "LOSS", label: "Loss" },
];

const reportStatuses = [
  { value: "", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "UNDER_REVIEW", label: "Under review" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "REJECTED", label: "Rejected" },
];

export function ReportsToolbar({
  type,
  status,
  onTypeChange,
  onStatusChange,
  searchInput,
  filtersApplied,
  onReset,
  assetOptions,
  canReport,
}: {
  type: string;
  status: string;
  onTypeChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  filtersApplied: boolean;
  onReset: () => void;
  assetOptions: Choice[];
  canReport: boolean;
}) {
  const search = useDebouncedSearch(searchInput.value, searchInput.change, searchInput.resetKey);
  return (
    <section aria-label="Damage Report Filters" data-responsive-filters className="dash-panel @container/filter-bar">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <WorkflowChips
          segmented
          label="Report type"
          value={type}
          change={onTypeChange}
          items={reportTypes}
        />
        <div role="group" aria-label="Table actions" className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11">
          <ReportIncident
            responsive
            label="Report incident"
            assetOptions={assetOptions}
            trigger={<Button disabled={!canReport}>Report incident</Button>}
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-b-[inherit] border-t bg-muted/30 px-3 py-2 sm:px-4">
        <label data-slot="filter-search" className="relative block w-full min-w-0 flex-[1_1_16rem] sm:max-w-96">
          <span className="sr-only">Search damage and loss reports.</span>
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
            value={search.value}
            onChange={(event) => search.change(event.target.value)}
            placeholder="Search reports."
          />
        </label>
        <div className="dash-filter-controls flex-[1_1_24rem] @min-[40rem]/filter-bar:justify-end">
          <WorkflowFilter
            label="Report status"
            fieldLabel="Status"
            value={status}
            onChange={onStatusChange}
            options={reportStatuses}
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
