import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { personalStatusLabel, statuses } from "@/features/requests/lib/request-status";
import type { RequestStatus } from "@/features/requests/lib/requests.types";
import { CreateAssetRequest } from "./form-dialog";

const ranges = [
  { value: "all", label: "All Time" },
  { value: "30", label: "Last 30 Days" },
  { value: "90", label: "Last 90 Days" },
];

export function MyRequestsToolbar({ total, counts, status, onStatusChange, range, onRangeChange, searchInput, hasFilters, onReset }: {
  total?: number;
  counts?: Record<RequestStatus, number>;
  status: RequestStatus | "";
  onStatusChange: (value: RequestStatus | "") => void;
  range: string;
  onRangeChange: (value: string) => void;
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  hasFilters: boolean;
  onReset: () => void;
}) {
  const search = useDebouncedSearch(searchInput.value, searchInput.change, searchInput.resetKey);
  const chips = [
    { value: "" as const, label: "All", count: total },
    ...statuses.map((value) => ({ value, label: personalStatusLabel(value), count: counts?.[value] })),
  ];

  return (
    <section aria-label="Request Filters" data-responsive-filters className="dash-panel @container/filter-bar">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <div role="group" aria-label="Request status" className="flex min-w-0 flex-wrap gap-0.5 rounded-md border bg-muted/60 p-0.5">
          {chips.map(({ value, label, count }) => (
            <Button
              key={value}
              type="button"
              variant="ghost"
              aria-pressed={status === value}
              className="text-xs text-muted-foreground aria-pressed:border-border aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs pointer-coarse:min-h-11"
              onClick={() => onStatusChange(value)}
            >
              {label}
              {count !== undefined && <span className="font-mono text-[11px] font-normal tabular-nums">{count.toLocaleString()}</span>}
            </Button>
          ))}
        </div>
        <div role="group" aria-label="Request actions" className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11">
          <CreateAssetRequest />
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-b-[inherit] border-t bg-muted/30 px-3 py-2 sm:px-4">
        <label data-slot="filter-search" className="relative block w-full min-w-0 flex-[1_1_16rem] sm:max-w-96">
          <span className="sr-only">Search ID, category, model, or reason.</span>
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
            value={search.value}
            onChange={(event) => search.change(event.target.value)}
            placeholder="Search requests."
          />
        </label>
        <div className="dash-filter-controls flex-[1_1_24rem] @min-[40rem]/filter-bar:justify-end">
          <Select value={range || "all"} onValueChange={(value) => onRangeChange(value === "all" ? "" : value)}>
            <SelectTrigger
              aria-label="Filter by submission date"
              wrapperSlot="workflow-filter"
              wrapperClassName="w-fit min-h-8 text-sm"
              className="min-h-[inherit] text-start *:data-[slot=select-value]:flex!"
              reset={range ? { label: "Reset date filter", onReset: () => onRangeChange("") } : undefined}
            >
              <SelectValue>
                <span className="shrink-0 text-foreground/75">Date:</span>
                <span className="truncate">{ranges.find(({ value }) => value === range)?.label ?? "All Time"}</span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              {ranges.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button type="button" variant="ghost" disabled={!hasFilters} onClick={onReset}>Reset filters</Button>
        </div>
      </div>
    </section>
  );
}
