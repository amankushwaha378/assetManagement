import { Download, Search } from "lucide-react";
import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { downloadCsv } from "@/lib/csv";
import { nameOf } from "@/lib/record-format";
import { WorkflowChips, WorkflowFilter } from "@/shared/workflow-ui";
import { queueStages, returnCode, stages, type Stage } from "../lib/return-status";
import type { ReturnRow } from "../lib/returns.types";
import { InitiateReturnDialog } from "./form-dialog";

const csvHeaders = [
  "Return ID",
  "Asset",
  "Assigned To",
  "Reason",
  "Expected Return Date",
  "Initiated Date",
  "Status",
];

function exportReturns(rows: ReturnRow[]) {
  const csvRows = [
    csvHeaders,
    ...rows.map((row) => [
      returnCode(row.id),
      `${row.assetTag} · ${row.modelName}`,
      [nameOf(row.custodian), row.custodian.department?.name]
        .filter(Boolean)
        .join(" · "),
      row.reason ?? "",
      row.expectedReturnDate ?? "",
      row.createdAt,
      stages[row.status].label,
    ]),
  ];
  downloadCsv("assetflow-returns.csv", csvRows);
}

export function ReturnsToolbar({
  status,
  count,
  onStatusChange,
  department,
  departments,
  onDepartmentChange,
  searchInput,
  filtersApplied,
  reset,
  rows,
  filtered,
  ready,
  exportButton,
}: {
  status: Stage | "open";
  count: (stage: Stage | "open") => number;
  onStatusChange: (value: Stage | "open") => void;
  department: string;
  departments: { id: number; name: string }[];
  onDepartmentChange: (value: string) => void;
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  filtersApplied: boolean;
  reset: () => void;
  rows: ReturnRow[];
  filtered: ReturnRow[];
  ready: boolean;
  exportButton: Ref<HTMLButtonElement>;
}) {
  const search = useDebouncedSearch(searchInput.value, searchInput.change, searchInput.resetKey);

  return (
    <section aria-label="Filter returns" data-responsive-filters className="dash-panel @container/filter-bar">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <WorkflowChips
          segmented
          label="Return stage"
          value={status}
          change={onStatusChange}
          items={[
            { value: "open", label: "All Open", count: count("open") },
            ...[
              ...queueStages,
              ...(count("CANCELLED") ? ["CANCELLED" as const] : []),
            ].map((stage) => ({
              value: stage,
              label: stages[stage].label,
              count: count(stage),
            })),
          ]}
        />
        <div
          role="group"
          aria-label="Table actions"
          className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11"
        >
          <Button
            ref={exportButton}
            type="button"
            variant="outline"
            disabled={!ready || !filtered.length}
            onClick={() => exportReturns(filtered)}
          >
            <Download data-icon="inline-start" aria-hidden="true" />
            Export CSV
          </Button>
          <InitiateReturnDialog rows={rows} ready={ready} />
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-b-[inherit] border-t bg-muted/30 px-3 py-2 sm:px-4">
        <label data-slot="filter-search" className="relative block w-full min-w-0 flex-[1_1_16rem] sm:max-w-96">
          <span className="sr-only">Search ID, tag, employee.</span>
          <Search
            className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
            value={search.value}
            onChange={(event) => search.change(event.target.value)}
            placeholder="Search returns."
          />
        </label>
        <div className="dash-filter-controls flex-[1_1_24rem] @min-[40rem]/filter-bar:justify-end">
          <WorkflowFilter
            label="Department"
            value={department}
            onChange={onDepartmentChange}
            options={[
              { value: "", label: "All" },
              ...[...departments]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map(({ id, name }) => ({ value: String(id), label: name })),
            ]}
          />
          <Button
            type="button"
            variant="ghost"
            onClick={reset}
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
