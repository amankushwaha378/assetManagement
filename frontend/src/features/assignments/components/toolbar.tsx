import { Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { User } from "@/shared/auth/lib/auth.types";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { downloadCsv } from "@/lib/csv";
import { nameOf, stamp } from "@/lib/record-format";
import { assignmentCode } from "../lib/assignments.format";
import type { AssignmentRow, AssignmentStage } from "../lib/assignments.types";
import { AssignmentFormDialog } from "./form-dialog";

const assignmentTypes = [
  { value: "request", label: "Request-based" },
  { value: "direct", label: "Direct" },
];

const csvHeaders = [
  "Assignment ID",
  "Asset",
  "Assigned To",
  "Assigned Date",
  "Expected Return Date",
  "Status",
];

function exportAssignments(rows: AssignmentRow[]) {
  downloadCsv("assetflow-assignments.csv", [
    [
      ...csvHeaders,
      "Linked Request",
      "Receipt Confirmed",
      "Closed Date",
      "Assignment Reason",
    ],
    ...rows.map((record) => [
      assignmentCode(record.id),
      `${record.assetTag} · ${record.modelName}`,
      [nameOf(record.assignedTo), record.assignedTo.department?.name].filter(Boolean).join(" · "),
      stamp(record.assignedAt),
      record.expectedReturnDate || "Indefinite",
      record.lossReportId ? "Lost" : record.returnedAt ? "Returned" : "Active",
      record.requestId ? `REQ-${record.requestId}` : "",
      record.receiptConfirmed ? "Yes" : "No",
      record.returnedAt ? stamp(record.returnedAt) : "",
      record.assignmentReason ?? "",
    ]),
  ]);
}

export function AssignmentsToolbar({
  user,
  stage,
  statusItems,
  onStageChange,
  department,
  departments,
  onDepartmentChange,
  type,
  onTypeChange,
  searchInput,
  filtersApplied,
  onReset,
  canExport,
  rows,
}: {
  user: User;
  stage: AssignmentStage;
  statusItems: { value: AssignmentStage; label: string; count?: number }[];
  onStageChange: (value: AssignmentStage) => void;
  department: string;
  departments: { id: number; name: string }[];
  onDepartmentChange: (value: string) => void;
  type: string;
  onTypeChange: (value: string) => void;
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  filtersApplied: boolean;
  onReset: () => void;
  canExport: boolean;
  rows: AssignmentRow[];
}) {
  const search = useDebouncedSearch(searchInput.value, searchInput.change, searchInput.resetKey);
  const selectedDepartment = departments.find(({ id }) => String(id) === department);
  const selectedType = assignmentTypes.find(({ value }) => value === type);

  return (
    <section aria-label="Assignment filters" data-responsive-filters className="dash-panel @container/filter-bar">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <div role="group" aria-label="Assignment status" className="flex min-w-0 flex-wrap gap-0.5 rounded-md border bg-muted/60 p-0.5">
          {statusItems.map(({ value, label, count }) => (
            <Button
              key={value}
              type="button"
              variant="ghost"
              aria-pressed={stage === value}
              className="text-xs text-muted-foreground aria-pressed:border-border aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs pointer-coarse:min-h-11"
              onClick={() => onStageChange(value)}
            >
              {label}
              {count !== undefined && (
                <span className="font-mono text-[11px] font-normal tabular-nums">{count.toLocaleString()}</span>
              )}
            </Button>
          ))}
        </div>
        <div role="group" aria-label="Table actions" className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11">
          <Button type="button" variant="outline" disabled={!canExport} onClick={() => exportAssignments(rows)}>
            <Download data-icon="inline-start" aria-hidden="true" />
            Export CSV
          </Button>
          <AssignmentFormDialog user={user} />
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-b-[inherit] border-t bg-muted/30 px-3 py-2 sm:px-4">
        <label data-slot="filter-search" className="relative block w-full min-w-0 flex-[1_1_16rem] sm:max-w-96">
          <span className="sr-only">Search assignments by ID, model, tag, or employee</span>
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
            value={search.value}
            onChange={(event) => search.change(event.target.value)}
            placeholder="Search ID, model, tag, employee."
          />
        </label>
        <div className="dash-filter-controls flex-[1_1_24rem] @min-[40rem]/filter-bar:justify-end">
          <Select value={selectedDepartment ? department : department ? "" : "all"} onValueChange={(value) => onDepartmentChange(value === "all" ? "" : value)}>
            <SelectTrigger
              aria-label="Department"
              title={department && !selectedDepartment ? "Department" : `Department: ${selectedDepartment?.name ?? "All"}`}
              wrapperSlot="workflow-filter"
              wrapperClassName="w-fit min-h-8 text-sm"
              className="min-h-[inherit] text-start text-[length:inherit]! *:data-[slot=select-value]:flex! *:data-[slot=select-value]:min-w-0"
              reset={department ? { label: "Reset department", onReset: () => onDepartmentChange("") } : undefined}
            >
              <SelectValue placeholder="Department">
                {(!department || selectedDepartment) && (
                  <>
                    <span className="shrink-0 text-foreground/75">Department:</span>
                    <span className="min-w-0 truncate">{selectedDepartment?.name ?? "All"}</span>
                  </>
                )}
              </SelectValue>
            </SelectTrigger>
            <SelectContent position="popper" align="start" className="max-w-(--radix-select-content-available-width)">
              <SelectItem value="all">All</SelectItem>
              {[...departments].sort((a, b) => a.name.localeCompare(b.name)).map(({ id, name }) => (
                <SelectItem key={id} value={String(id)}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={type || "all"} onValueChange={(value) => onTypeChange(value === "all" ? "" : value)}>
            <SelectTrigger
              aria-label="Assignment type"
              title={`Type: ${selectedType?.label ?? "All"}`}
              wrapperSlot="workflow-filter"
              wrapperClassName="w-fit min-h-8 text-sm"
              className="min-h-[inherit] text-start text-[length:inherit]! *:data-[slot=select-value]:flex! *:data-[slot=select-value]:min-w-0"
              reset={type ? { label: "Reset assignment type", onReset: () => onTypeChange("") } : undefined}
            >
              <SelectValue>
                <span className="shrink-0 text-foreground/75">Type:</span>
                <span className="min-w-0 truncate">{selectedType?.label ?? "All"}</span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent position="popper" align="start" className="max-w-(--radix-select-content-available-width)">
              <SelectItem value="all">All</SelectItem>
              {assignmentTypes.map(({ value, label }) => (
                <SelectItem key={value} value={value}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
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
