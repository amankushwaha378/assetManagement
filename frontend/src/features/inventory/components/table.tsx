import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type Header,
} from "@tanstack/react-table";
import { SearchX } from "lucide-react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ErrorState } from "@/components/common/feedback";
import { ExportSelectionCell, ExportSelectionHeader } from "@/components/data-table/export-selection";
import type { ExportSelection } from "@/hooks/use-export-selection";
import { columnSort, SortHeaderButton } from "@/components/data-table/record-sort";
import { TablePagination } from "@/components/data-table/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AssetSummary } from "@/lib/asset-records";
import {
  createInventoryColumns,
  type InventoryColumnMeta,
} from "./columns";
import type { InventoryAction } from "./row-actions";

export function InventoryTable({
  rows,
  page,
  pageSize,
  totalPages,
  summary,
  ready,
  loading,
  error,
  selection,
  sort,
  onSort,
  onPage,
  onPageSize,
  choose,
}: {
  rows: AssetSummary[];
  page: number;
  pageSize: number;
  totalPages: number;
  summary: string;
  ready: boolean;
  loading: boolean;
  error?: { message: string; retry: () => void };
  selection: ExportSelection<AssetSummary>;
  sort: string;
  onSort: (value: string) => void;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
  choose: (action: InventoryAction) => void;
}) {
  const navigate = useNavigate();
  const columns = useMemo(() => createInventoryColumns(choose), [choose]);
  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (asset) => String(asset.id),
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
  });

  return (
    <section
      className="dash-panel overflow-hidden"
      aria-label="Inventory Asset Grid"
    >
      {error ? (
        <div className="p-4">
          <ErrorState message={error.message} retry={error.retry} />
        </div>
      ) : (
        <Table
          data-trailing-actions
          responsive
          aria-busy={loading}
          scrollLabel="Inventory rows"
          scrollKey={`${page}:${pageSize}`}
          empty={
            ready && !rows.length ? (
              <>
                <SearchX
                  className="size-7 text-muted-foreground"
                  aria-hidden="true"
                />
                <p className="dash-title">No matching assets found</p>
                <p className="text-xs text-muted-foreground">
                  Try clearing the search or resetting the active filters.
                </p>
              </>
            ) : undefined
          }
        >
          <TableHeader>
            <TableRow>
              <ExportSelectionHeader
                rows={rows}
                selection={selection}
                disabled={loading}
              />
              {table.getLeafHeaders().map((header) => (
                <InventoryColumnHeader
                  key={header.id}
                  header={header}
                  sort={{ value: sort, onChange: onSort }}
                />
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading
              ? Array.from({ length: Math.min(pageSize, 8) }, (_, i) => (
                  <TableRow key={i}>
                    <TableCell
                      colSpan={columns.length + 1}
                      className="px-4 py-3"
                    >
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              : table.getRowModel().rows.map((row) => {
                  const asset = row.original;
                  return (
                    <TableRow
                      key={row.id}
                      data-state={
                        selection.isSelected(asset) ? "selected" : undefined
                      }
                      className="cursor-pointer hover:bg-[var(--dash-raised)]"
                      onClick={(event) => {
                        const target = event.target;
                        if (
                          event.defaultPrevented ||
                          !(target instanceof Element) ||
                          !event.currentTarget.contains(target) ||
                          target.closest(
                            "a, button, input, label, [data-inventory-actions]",
                          )
                        )
                          return;
                        navigate(`/inventory/${asset.id}`, {
                          state: { openedFromDetailLink: true },
                        });
                      }}
                    >
                      <ExportSelectionCell row={asset} selection={selection} />
                      {row.getVisibleCells().map((cell) => {
                        const meta = cell.column.columnDef.meta as
                          | InventoryColumnMeta
                          | undefined;
                        return (
                          <TableCell
                            key={cell.id}
                            data-column-priority={meta?.priority}
                            data-inventory-actions={
                              cell.column.id === "actions" ? "" : undefined
                            }
                            className={meta?.cellClassName ?? "py-2.5"}
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                })}
          </TableBody>
        </Table>
      )}
      <TablePagination
        compact
        label="Inventory"
        page={page}
        pages={totalPages}
        onPage={onPage}
        pageSize={pageSize}
        onPageSize={onPageSize}
        summary={summary}
        disabled={!ready}
      />
    </section>
  );
}

function InventoryColumnHeader({
  header,
  sort,
}: {
  header: Header<AssetSummary, unknown>;
  sort: { value: string; onChange: (value: string) => void };
}) {
  const { column } = header;
  const meta = column.columnDef.meta as InventoryColumnMeta | undefined;
  const label = flexRender(column.columnDef.header, header.getContext());
  const sortKeys = meta?.sort;
  const headerSort = sortKeys && columnSort(sort, ...sortKeys);
  const tagSort =
    column.id === "asset" && columnSort(sort, "tag_asc", "tag_desc");

  return (
    <TableHead
      scope="col"
      aria-sort={
        headerSort?.direction ?? (tagSort ? tagSort.direction : undefined)
      }
      data-column-priority={meta?.priority}
      className={column.id === "actions" ? "text-right" : undefined}
    >
      {headerSort ? (
        <SortHeaderButton sort={headerSort}>{label}</SortHeaderButton>
      ) : (
        label
      )}
      {tagSort && (
        <span className="ml-2 inline-flex border-l pl-2">
          <SortHeaderButton sort={tagSort}>Tag</SortHeaderButton>
        </span>
      )}
    </TableHead>
  );
}
