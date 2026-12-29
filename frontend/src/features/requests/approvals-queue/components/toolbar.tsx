import { Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { downloadCsv } from "@/lib/csv";
import { formatStatus, nameOf, stamp } from "@/lib/record-format";
import { departmentLabel, modelLabel } from "../../components/approval-display";
import { requestCode } from "../../lib/requests.format";
import type { AssetRequest } from "../../lib/requests.types";

const queueStatuses = ["PENDING", "APPROVED", "REJECTED"] as const;
export type QueueFilter = (typeof queueStatuses)[number] | "";
const headers = ["Request ID", "Requester", "Department", "Category", "Requested Model", "Reason", "Submitted Date", "Status"];

export function ApprovalsToolbar({ rows, total, counts, status, onStatusChange, filters, searchInput, hasFilters, onReset }: {
  rows: AssetRequest[];
  total?: number;
  counts?: Record<Exclude<QueueFilter, "">, number>;
  status: QueueFilter;
  onStatusChange: (status: QueueFilter) => void;
  filters: {
    label: string;
    ariaLabel?: string;
    allLabel?: string;
    options: { value: string; label: string }[];
    value: string;
    onChange: (value: string) => void;
  }[];
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  hasFilters: boolean;
  onReset: () => void;
}) {
  const search = useDebouncedSearch(searchInput.value, searchInput.change, searchInput.resetKey);
  const chips = [
    ...queueStatuses.map((value) => ({ value, label: formatStatus(value), count: counts?.[value] })),
    { value: "" as const, label: "All Statuses", count: total },
  ];

  function exportQueue() {
    downloadCsv("assetflow-approvals.csv", [
      headers,
      ...rows.map((row) => [
        requestCode(row.id), nameOf(row.requester), departmentLabel(row), row.category.name,
        modelLabel(row), row.reason, stamp(row.createdAt), formatStatus(row.status),
      ]),
    ]);
  }

  return (
    <section aria-label="Approval filters" data-responsive-filters className="dash-panel @container/filter-bar">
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
        <div role="group" aria-label="Approval actions" className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11">
          <Button type="button" variant="outline" disabled={total === undefined || !rows.length} onClick={exportQueue}>
            <Download data-icon="inline-start" aria-hidden="true" /> Export CSV
          </Button>
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-b-[inherit] border-t bg-muted/30 px-3 py-2 sm:px-4">
        <label data-slot="filter-search" className="relative block w-full min-w-0 flex-[1_1_16rem] sm:max-w-96">
          <span className="sr-only">Search ID, requester, model.</span>
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
            value={search.value}
            onChange={(event) => search.change(event.target.value)}
            placeholder="Search approvals."
          />
        </label>
        <div className="dash-filter-controls flex-[1_1_24rem] @min-[40rem]/filter-bar:justify-end">
          {filters.map(({ label, ariaLabel = `Filter by ${label.toLowerCase()}`, allLabel = "All", options, value, onChange }) => (
            <Select key={label} value={value || "all"} onValueChange={(next) => onChange(next === "all" ? "" : next)}>
              <SelectTrigger
                aria-label={ariaLabel}
                wrapperSlot="workflow-filter"
                wrapperClassName="w-fit min-h-8 text-sm"
                className="min-h-[inherit] text-start *:data-[slot=select-value]:flex!"
                reset={value ? { label: `Reset ${label.toLowerCase()} filter`, onReset: () => onChange("") } : undefined}
              >
                <SelectValue>
                  <span className="shrink-0 text-foreground/75">{label}:</span>
                  <span className="truncate">{options.find((option) => option.value === value)?.label ?? allLabel}</span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                <SelectItem value="all">{allLabel}</SelectItem>
                {options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
              </SelectContent>
            </Select>
          ))}
          <Button type="button" variant="ghost" disabled={!hasFilters} onClick={onReset}>Reset filters</Button>
        </div>
      </div>
    </section>
  );
}
