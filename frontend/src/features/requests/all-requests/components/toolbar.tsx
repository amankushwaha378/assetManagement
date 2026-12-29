import { Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { downloadCsv } from "@/lib/csv";
import { formatStatus, nameOf, stamp } from "@/lib/record-format";
import { statuses } from "../../lib/request-status";
import { requestCode, requestedModelName } from "../../lib/requests.format";
import type { AssetRequest, RequestStatus } from "../../lib/requests.types";

const csvHeaders = ["Request ID", "Category", "Requested Model", "Requester", "Reason", "Submitted Date", "Status"];

export function RequestsToolbar({
  rows, total, counts, status, onStatusChange, category, categories, onCategoryChange, searchInput, filtersActive, onReset,
}: {
  rows: AssetRequest[];
  total?: number;
  counts?: Record<RequestStatus, number>;
  status: RequestStatus | "";
  onStatusChange: (status: RequestStatus | "") => void;
  category: string;
  categories: { id: number; name: string }[];
  onCategoryChange: (value: string) => void;
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  filtersActive: boolean;
  onReset: () => void;
}) {
  const search = useDebouncedSearch(searchInput.value, searchInput.change, searchInput.resetKey);
  const chips = [
    { value: "" as const, label: "All", count: total },
    ...statuses.map((value) => ({ value, label: formatStatus(value), count: counts?.[value] })),
  ];
  const selectedCategory = categories.find(({ id }) => String(id) === category);

  function exportRequests() {
    downloadCsv("assetflow-requests.csv", [
      csvHeaders,
      ...rows.map((row) => [
        requestCode(row.id),
        row.category.name,
        row.model ? requestedModelName(row.model) : "Any model",
        nameOf(row.requester),
        row.reason,
        stamp(row.createdAt),
        formatStatus(row.status),
      ]),
    ]);
  }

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
          <Button type="button" variant="outline" disabled={total === undefined || !rows.length} onClick={exportRequests}>
            <Download data-icon="inline-start" aria-hidden="true" /> Export CSV
          </Button>
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-b-[inherit] border-t bg-muted/30 px-3 py-2 sm:px-4">
        <label data-slot="filter-search" className="relative block w-full min-w-0 flex-[1_1_16rem] sm:max-w-96">
          <span className="sr-only">Search ID, model, reason, requester.</span>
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
          <Select value={category || "all"} onValueChange={(next) => onCategoryChange(next === "all" ? "" : next)}>
            <SelectTrigger
              aria-label="Asset category"
              wrapperSlot="workflow-filter"
              wrapperClassName="w-fit min-h-8 text-sm"
              className="min-h-[inherit] text-start *:data-[slot=select-value]:flex!"
              reset={category ? { label: "Reset asset category", onReset: () => onCategoryChange("") } : undefined}
            >
              <SelectValue>
                <span className="shrink-0 text-foreground/75">Category:</span>
                <span className="truncate">{selectedCategory?.name ?? "All"}</span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              <SelectItem value="all">All</SelectItem>
              {categories.map(({ id, name }) => <SelectItem key={id} value={String(id)}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button type="button" variant="ghost" disabled={!filtersActive} onClick={onReset}>Reset filters</Button>
        </div>
      </div>
    </section>
  );
}
