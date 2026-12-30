import type { Ref } from "react";
import {
  ChevronDown,
  Download,
  History,
  ListChecks,
  MoreHorizontal,
  RefreshCw,
  Rows3,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ReportFilterOption, ReportFilters } from "../lib/reports.types";

const option = ({ id, name }: ReportFilterOption) => ({
  value: String(id),
  label: name,
});

export const dateRanges = [
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "6m", label: "Last 6 months" },
  { value: "ytd", label: "Year to date" },
  { value: "12m", label: "Last 12 months" },
  { value: "", label: "All dates" },
  { value: "quarter", label: "This quarter" },
];

function ReportFilter({
  label,
  value,
  onChange,
  options,
  resetValue = "",
  fieldLabel = label,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<{ value: string; label: string }>;
  resetValue?: string;
  fieldLabel?: string;
}) {
  const selected = options.find((option) => option.value === value);
  return (
    <Select
      value={selected ? `filter:${value}` : ""}
      onValueChange={(next) => onChange(next.slice("filter:".length))}
    >
      <SelectTrigger
        aria-label={label}
        title={selected ? `${fieldLabel}: ${selected.label}` : fieldLabel}
        wrapperSlot="workflow-filter"
        wrapperClassName="w-fit min-h-8 text-sm"
        className="min-h-[inherit] text-start text-[length:inherit]! *:data-[slot=select-value]:flex! *:data-[slot=select-value]:min-w-0"
        reset={
          value !== resetValue
            ? {
                label: `Reset ${label.toLowerCase()}`,
                onReset: () => onChange(resetValue),
              }
            : undefined
        }
      >
        <SelectValue placeholder={fieldLabel}>
          {selected && (
            <>
              <span className="shrink-0 text-foreground/75">{fieldLabel}:</span>
              <span className="min-w-0 truncate">{selected.label}</span>
            </>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        position="popper"
        align="start"
        className="max-w-(--radix-select-content-available-width)"
      >
        <SelectGroup>
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={`filter:${option.value}`}
              className="wrap-anywhere"
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function ReportsToolbar({
  dateField,
  defaultPeriod,
  filters,
  hasFilters,
  isSoftware,
  departments,
  categories,
  setFilter,
  onReset,
  showExport,
  canExport,
  exportButton,
  selectedCount,
  totalCount,
  onExport,
  refreshing,
  onRefresh,
}: {
  dateField: string;
  defaultPeriod: string;
  filters: ReportFilters;
  hasFilters: boolean;
  isSoftware: boolean;
  departments: ReportFilterOption[];
  categories: ReportFilterOption[];
  setFilter: (field: keyof ReportFilters, value: string) => void;
  onReset: () => void;
  showExport: boolean;
  canExport: boolean;
  exportButton: Ref<HTMLButtonElement>;
  selectedCount: number;
  totalCount: number;
  onExport: (scope: "selected" | "all") => void;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  return (
    <section
      aria-label="Report filters"
      data-responsive-filters
      className="dash-panel @container/filter-bar"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <div className="dash-filter-controls flex-[1_1_24rem]">
          <ReportFilter
            label={`Filter by date range (${dateField})`}
            fieldLabel="Date range"
            value={filters.period}
            resetValue={defaultPeriod}
            onChange={(next) => setFilter("period", next)}
            options={dateRanges}
          />
          {isSoftware ? (
            <span className="text-xs text-muted-foreground">
              Organization-wide
            </span>
          ) : (
            <>
              <ReportFilter
                label="Filter by department"
                fieldLabel="Department"
                value={filters.departmentId}
                onChange={(next) => setFilter("departmentId", next)}
                options={[
                  { value: "", label: "All" },
                  ...departments.map(option),
                ]}
              />
              <ReportFilter
                label="Filter by category"
                fieldLabel="Category"
                value={filters.categoryId}
                onChange={(next) => setFilter("categoryId", next)}
                options={[
                  { value: "", label: "All" },
                  ...categories.map(option),
                ]}
              />
            </>
          )}
          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              onClick={onReset}
              className="shrink-0 whitespace-nowrap max-lg:h-8 max-lg:px-2 max-lg:text-xs pointer-coarse:min-h-11"
            >
              Reset filters
            </Button>
          )}
          <div
            role="group"
            aria-label="Report actions"
            className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11"
          >
            {showExport && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" ref={exportButton} disabled={!canExport || totalCount === 0}>
                    <Download data-icon="inline-start" aria-hidden="true" />
                    {selectedCount ? `Export CSV (${selectedCount})` : "Export CSV"}
                    <ChevronDown data-icon="inline-end" className="opacity-60" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={6}
                  className="w-60 max-w-(--radix-dropdown-menu-content-available-width)"
                >
                  <DropdownMenuItem
                    className="min-h-9 gap-2.5 px-2.5 pointer-coarse:min-h-11"
                    disabled={!selectedCount}
                    onSelect={() => onExport("selected")}
                  >
                    <ListChecks className="text-muted-foreground" aria-hidden="true" />
                    <span>Selected rows</span>
                    <Badge variant="neutral" className="ms-auto min-w-7 tabular-nums">{selectedCount.toLocaleString()}</Badge>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="min-h-9 gap-2.5 px-2.5 pointer-coarse:min-h-11"
                    onSelect={() => onExport("all")}
                  >
                    <Rows3 className="text-muted-foreground" aria-hidden="true" />
                    <span>All matching rows</span>
                    <Badge variant="neutral" className="ms-auto min-w-7 tabular-nums">{totalCount.toLocaleString()}</Badge>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="pointer-coarse:size-11"
                  aria-label="More report actions"
                  title="More report actions"
                >
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-40">
                <DropdownMenuItem
                  disabled={refreshing}
                  onSelect={onRefresh}
                >
                  <RefreshCw aria-hidden="true" />
                  Refresh
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/audit">
                    <History aria-hidden="true" />
                    Audit Logs
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </section>
  );
}
