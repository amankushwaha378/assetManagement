import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type OnChangeFn,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePanelHeader,
  TableRow,
} from "@/components/ui/table";
import { TablePagination } from "@/components/data-table/table-pagination";
import { WorkflowSearch } from "@/shared/workflow-ui";
import {
  ExportSelectionCell,
  ExportSelectionHeader,
  type ExportSelection,
} from "@/components/data-table/export-selection";

type Props<T> = {
  caption: string;
  columns: ColumnDef<T>[];
  rows: T[];
  rowId: (row: T) => string;
  page: number;
  pages: number;
  total: number;
  onPage: (page: number) => void;
  pageSize: number;
  onPageSize: (size: number) => void;
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  loading?: boolean;
  empty?: ReactNode;
  embedded?: boolean;
  selection?: ExportSelection<T>;
  responsive?: boolean;
  columnPriorities?: Partial<Record<string, "medium" | "wide">>;
};

export function DataTable<T>({
  caption,
  columns,
  rows,
  rowId,
  page,
  pages,
  total,
  onPage,
  pageSize,
  onPageSize,
  sorting,
  onSortingChange,
  loading,
  empty,
  embedded = false,
  selection,
  responsive = false,
  columnPriorities,
}: Props<T>) {
  const table = useReactTable({
    data: rows,
    columns,
    getRowId: rowId,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    manualPagination: true,
    enableSorting: Boolean(onSortingChange),
    state: sorting ? { sorting } : undefined,
    onSortingChange,
  });
  return (
    <div
      className={
        embedded ? "min-w-0 overflow-hidden" : "dash-panel overflow-hidden"
      }
      aria-busy={loading}
    >
      {!embedded && (
        <TablePanelHeader title={caption}>
          <span className="dash-mono" aria-live="polite">
            {loading ? (
              "Loading…"
            ) : (
              <span className={responsive ? "hidden lg:inline" : undefined}>
                {total} {total === 1 ? "record" : "records"}
              </span>
            )}
          </span>
        </TablePanelHeader>
      )}
      <Table
        responsive={responsive}
        className={responsive ? undefined : "min-w-[36rem]"}
        scrollLabel={caption}
        scrollKey={`${page}:${pageSize}`}
        empty={
          !loading && !rows.length
            ? (empty ?? "No matching records.")
            : undefined
        }
      >
        <caption className="sr-only">{caption}</caption>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {selection && (
                <ExportSelectionHeader
                  rows={rows}
                  selection={selection}
                  disabled={loading}
                />
              )}
              {group.headers.map((header) => {
                const sort = header.column.getIsSorted();
                const Icon =
                  sort === "asc"
                    ? ArrowUp
                    : sort === "desc"
                      ? ArrowDown
                      : ArrowUpDown;
                const label = flexRender(
                  header.column.columnDef.header,
                  header.getContext(),
                );
                return (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    scope="col"
                    data-column-priority={columnPriorities?.[header.column.id]}
                    className={
                      header.column.id === "actions" ? "text-right" : undefined
                    }
                    aria-sort={
                      sort === "asc"
                        ? "ascending"
                        : sort === "desc"
                          ? "descending"
                          : undefined
                    }
                  >
                    {header.isPlaceholder ? null : header.column.getCanSort() ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="px-0 text-xs font-semibold hover:bg-transparent hover:underline"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {label}
                        <Icon
                          className="size-3"
                          aria-hidden="true"
                          data-icon="inline-end"
                        />
                      </Button>
                    ) : (
                      label
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {loading
            ? Array.from({ length: 4 }, (_, index) => (
                <TableRow key={index}>
                  {selection && <TableCell />}
                  {table.getVisibleLeafColumns().map((column) => (
                    <TableCell key={column.id} data-column-priority={columnPriorities?.[column.id]}>
                      <Skeleton className={responsive ? "h-4 w-12 max-w-full" : "h-4 w-24"} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={
                    selection?.isSelected(row.original) ? "selected" : undefined
                  }
                >
                  {selection && (
                    <ExportSelectionCell
                      row={row.original}
                      selection={selection}
                    />
                  )}
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      data-column-priority={columnPriorities?.[cell.column.id]}
                      className={
                        cell.column.id === "actions" ? "text-right" : undefined
                      }
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
        </TableBody>
      </Table>
      <TablePagination
        compact={responsive}
        label={caption}
        page={page}
        pages={pages}
        onPage={onPage}
        pageSize={pageSize}
        onPageSize={onPageSize}
        summary={`${total} records`}
        disabled={loading}
      />
    </div>
  );
}

export function FilterBar({
  search,
  onSearch,
  filters,
  children,
}: {
  search: string;
  onSearch: (value: string) => void;
  filters?: ReadonlyArray<{ label: string; remove: () => void }>;
  children?: ReactNode;
}) {
  return (
    <div className="dash-filter-bar">
      <WorkflowSearch
        label="Search records"
        placeholder="Search records…"
        value={search}
        change={onSearch}
      />
      {children}
      {!!filters?.length && (
        <div
          role="group"
          aria-label="Applied filters"
          className="flex min-w-0 flex-wrap gap-2"
        >
          {filters.map(({ label, remove }) => (
            <Button
              key={label}
              type="button"
              variant="filter"
              data-applied
              aria-label={`Remove filter: ${label}`}
              onClick={remove}
            >
              {label}
              <X aria-hidden="true" data-icon="inline-end" />
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
