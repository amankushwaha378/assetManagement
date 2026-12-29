import {
  ChevronDown,
  Download,
  ListChecks,
  Rows3,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Category } from "@/features/admin/categories/lib/types";
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { downloadCsv } from "@/lib/csv";
import { stamp } from "@/lib/record-format";
import type { Model } from "../lib/types";
import { ModelFormDialog } from "./form-dialog";

const csvHeaders = [
  "Manufacturer",
  "Model Name",
  "Category",
  "Description",
  "Tracked Assets",
  "Created Date",
];

function modelCsvRow(model: Model) {
  return [
    model.manufacturer,
    model.modelName,
    model.category.name,
    model.description || "—",
    String(model.assetCount),
    stamp(model.createdAt),
  ];
}

export function ModelsToolbar({
  searchInput,
  categoryId,
  categories,
  onCategoryChange,
  manufacturerSuggestions,
  hasFilters,
  onReset,
  rows,
  selectedRows,
  exportDisabled,
}: {
  searchInput: {
    value: string;
    change: (value: string) => void;
    resetKey?: number;
  };
  categoryId: string;
  categories: Pick<Category, "id" | "name">[];
  onCategoryChange: (id: string) => void;
  manufacturerSuggestions: string[];
  hasFilters: boolean;
  onReset: () => void;
  rows: Model[];
  selectedRows: Model[];
  exportDisabled: boolean;
}) {
  const debouncedSearch = useDebouncedSearch(
    searchInput.value,
    searchInput.change,
    searchInput.resetKey,
  );
  const selectedCategory = categories.find(({ id }) => String(id) === categoryId);

  function handleExport(scope: "selected" | "all") {
    const exported = scope === "all" ? rows : selectedRows;
    downloadCsv("assetflow-models.csv", [
      csvHeaders,
      ...exported.map(modelCsvRow),
    ]);
    toast.success("CSV exported");
  }

  return (
    <section
      aria-label="Filter Models"
      data-responsive-filters
      className="dash-panel @container/filter-bar"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-4">
        <div className="dash-filter-controls flex-[1_1_24rem]">
          <div className="min-w-0 basis-full @min-[36rem]/filter-bar:flex-[1_1_12rem] @min-[36rem]/filter-bar:max-w-80">
            <label
              data-slot="filter-search"
              className="relative block w-full max-w-full shrink-0"
            >
              <span className="sr-only">Search manufacturer or model.</span>
              <Search
                className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
                value={debouncedSearch.value}
                onChange={(event) => debouncedSearch.change(event.target.value)}
                placeholder="Search manufacturer or model."
              />
            </label>
          </div>
          <Select value={categoryId} onValueChange={onCategoryChange}>
            <SelectTrigger
              aria-label="Filter by category"
              wrapperSlot="workflow-filter"
              wrapperClassName="w-fit min-h-8 text-sm"
              className="min-h-[inherit] text-start *:data-[slot=select-value]:flex!"
              reset={categoryId === "all" ? undefined : {
                label: "Reset category filter",
                onReset: () => onCategoryChange("all"),
              }}
            >
              <SelectValue>
                <span className="shrink-0 text-foreground/75">Category:</span>
                <span className="truncate">{selectedCategory?.name ?? "All"}</span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              <SelectItem value="all">All</SelectItem>
              {categories.map(({ id, name }) => (
                <SelectItem key={id} value={String(id)}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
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
            aria-label="Models actions"
            className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11"
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  disabled={exportDisabled || rows.length === 0}
                >
                  <Download data-icon="inline-start" aria-hidden="true" />
                  {selectedRows.length
                    ? `Export CSV (${selectedRows.length})`
                    : "Export CSV"}
                  <ChevronDown
                    data-icon="inline-end"
                    className="opacity-60"
                    aria-hidden="true"
                  />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={6}
                className="w-60 max-w-(--radix-dropdown-menu-content-available-width)"
              >
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    className="min-h-9 gap-2.5 px-2.5 pointer-coarse:min-h-11"
                    disabled={!selectedRows.length}
                    onSelect={() => handleExport("selected")}
                  >
                    <ListChecks
                      className="text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>Selected rows</span>
                    <Badge
                      variant="neutral"
                      className="ms-auto min-w-7 tabular-nums"
                    >
                      {selectedRows.length.toLocaleString()}
                    </Badge>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="min-h-9 gap-2.5 px-2.5 pointer-coarse:min-h-11"
                    onSelect={() => handleExport("all")}
                  >
                    <Rows3
                      className="text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>All matching rows</span>
                    <Badge
                      variant="neutral"
                      className="ms-auto min-w-7 tabular-nums"
                    >
                      {rows.length.toLocaleString()}
                    </Badge>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <ModelFormDialog manufacturerSuggestions={manufacturerSuggestions} />
          </div>
        </div>
      </div>
    </section>
  );
}
