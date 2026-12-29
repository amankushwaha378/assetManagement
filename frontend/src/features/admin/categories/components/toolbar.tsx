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
import { useDebouncedSearch } from "@/hooks/use-debounced-search";
import { downloadCsv } from "@/lib/csv";
import { stamp } from "@/lib/record-format";
import type { Category } from "../lib/types";
import { CategoryFormDialog } from "./form-dialog";

const csvHeaders = [
  "Category Name",
  "Description",
  "Created Date",
];

function categoryCsvRow(category: Category) {
  return [
    category.name,
    category.description || "-",
    stamp(category.createdAt),
  ];
}

export function CategoriesToolbar({
  searchInput,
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
  hasFilters: boolean;
  onReset: () => void;
  rows: Category[];
  selectedRows: Category[];
  exportDisabled: boolean;
}) {
  const debouncedSearch = useDebouncedSearch(
    searchInput.value,
    searchInput.change,
    searchInput.resetKey,
  );

  function handleExport(scope: "selected" | "all") {
    const exported = scope === "all" ? rows : selectedRows;
    downloadCsv("assetflow-categories.csv", [
      csvHeaders,
      ...exported.map(categoryCsvRow),
    ]);
    toast.success("CSV exported");
  }

  return (
    <section
      aria-label="Filter Categories"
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
              <span className="sr-only">Search categories.</span>
              <Search
                className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                className="rounded-sm bg-[var(--dash-inset)] pl-8 md:text-[13px] dark:bg-[var(--dash-inset)]"
                value={debouncedSearch.value}
                onChange={(event) => debouncedSearch.change(event.target.value)}
                placeholder="Search categories."
              />
            </label>
          </div>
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
            aria-label="Categories actions"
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
            <CategoryFormDialog />
          </div>
        </div>
      </div>
    </section>
  );
}
