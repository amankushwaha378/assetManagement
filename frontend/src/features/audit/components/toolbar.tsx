import { ChartNoAxesCombined, ChevronDown, Download, ListChecks, LoaderCircle, MoreHorizontal, Rows3, Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { errorMessage } from "@/lib/api";

export function AuditToolbar({ filters, searchInput, hasFilters, onReset, total, selectedCount, exportDisabled, onExport }: {
  filters: { label: string; ariaLabel: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }[];
  searchInput: { value: string; change: (value: string) => void; resetKey: number };
  hasFilters: boolean;
  onReset: () => void;
  total: number;
  selectedCount: number;
  exportDisabled: boolean;
  onExport: (scope: "selected" | "all") => Promise<void>;
}) {
  const [exporting, setExporting] = useState(false);
  const search = useDebouncedSearch(searchInput.value, searchInput.change, searchInput.resetKey);

  async function exportRows(scope: "selected" | "all") {
    setExporting(true);
    try {
      await onExport(scope);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setExporting(false);
    }
  }

  return (
    <section aria-label="Audit filters" data-responsive-filters className="dash-panel @container/filter-bar">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <div className="dash-filter-controls flex-[1_1_24rem]">
          <label data-slot="filter-search" className="relative block min-w-0 basis-full @min-[36rem]/filter-bar:flex-[1_1_12rem] @min-[36rem]/filter-bar:max-w-80">
            <span className="sr-only">Search tag, model, or description.</span>
            <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
            <Input type="search" maxLength={200} placeholder="Search audit events." value={search.value} onChange={(event) => search.change(event.target.value)} className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]" />
          </label>
          {filters.map(({ label, ariaLabel, value, options, onChange }) => (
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
                  <span className="truncate">{options.find((option) => option.value === value)?.label ?? "All"}</span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                <SelectItem value="all">All</SelectItem>
                {options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
              </SelectContent>
            </Select>
          ))}
          {hasFilters && <Button type="button" variant="ghost" onClick={onReset}>Reset filters</Button>}
          <div role="group" aria-label="Audit actions" className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" disabled={exportDisabled || exporting || total === 0}>
                  {exporting ? <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" /> : <Download data-icon="inline-start" aria-hidden="true" />}
                  {exporting ? "Exporting…" : selectedCount ? `Export CSV (${selectedCount})` : "Export CSV"}
                  {!exporting && <ChevronDown data-icon="inline-end" aria-hidden="true" />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={6} className="w-60 max-w-(--radix-dropdown-menu-content-available-width)">
                <DropdownMenuItem disabled={!selectedCount} onSelect={() => void exportRows("selected")}>
                  <ListChecks aria-hidden="true" /> Selected rows
                  <Badge variant="neutral" className="ms-auto tabular-nums">{selectedCount.toLocaleString()}</Badge>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void exportRows("all")}>
                  <Rows3 aria-hidden="true" /> All matching rows
                  <Badge variant="neutral" className="ms-auto tabular-nums">{total.toLocaleString()}</Badge>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="icon" className="pointer-coarse:size-11" aria-label="More audit actions">
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-36">
                <DropdownMenuItem asChild>
                  <Link to="/reports"><ChartNoAxesCombined aria-hidden="true" /> Reports</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </section>
  );
}
