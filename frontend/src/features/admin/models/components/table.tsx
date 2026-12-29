import {
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useMemo, type MouseEvent } from "react";
import { ErrorState } from "@/components/common/feedback";
import {
  ExportSelectionCell,
  ExportSelectionHeader,
} from "@/components/data-table/export-selection";
import {
  SortHeaderButton,
  type HeaderSort,
} from "@/components/data-table/record-sort";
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
import type { ExportSelection } from "@/hooks/use-export-selection";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import { errorMessage } from "@/lib/api";
import type { Model } from "../lib/types";
import { getModelsColumns } from "./columns";

const columnPriorities: Partial<Record<string, "medium" | "wide">> = {
  Manufacturer: "medium",
  Category: "medium",
  Description: "wide",
  "Created Date": "wide",
};

export function ModelsTable({
  rows,
  selection,
  nameSort,
  dateSort,
  page,
  setPage,
  loading,
  error,
  retry,
  onOpenDetails,
  onEdit,
  onDelete,
  deleteBlockers,
}: {
  rows: Model[];
  selection: ExportSelection<Model>;
  nameSort: HeaderSort;
  dateSort: HeaderSort;
  page: number;
  setPage: (page: number) => void;
  loading: boolean;
  error: unknown;
  retry: () => void;
  onOpenDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
  onEdit: (model: Model) => void;
  onDelete: (model: Model) => void;
  deleteBlockers: (model: Model) => string[];
}) {
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const visible = useMemo(
    () => rows.slice((current - 1) * pageSize, current * pageSize),
    [rows, current, pageSize],
  );

  const columns = useMemo(
    () => getModelsColumns({ onOpenDetails, onEdit, onDelete, deleteBlockers }),
    [onOpenDetails, onEdit, onDelete, deleteBlockers],
  );

  const sortHeaders: Partial<Record<string, HeaderSort>> = {
    "Model Name": nameSort,
    "Created Date": dateSort,
  };

  const table = useReactTable({
    data: visible,
    columns,
    getRowId: (row) => String(row.id),
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
  });

  return (
    <section
      className="dash-panel overflow-hidden max-lg:[&_[data-slot=table-cell]]:py-1.5"
      aria-label="Models table"
    >
      {error ? (
        <div className="p-4">
          <ErrorState message={errorMessage(error)} retry={retry} />
        </div>
      ) : (
        <Table
          data-trailing-actions
          responsive
          scrollLabel="Models rows"
          scrollKey={`${current}:${pageSize}`}
          empty={
            !loading && !rows.length ? (
              <p className="dash-title">No models match your filters</p>
            ) : undefined
          }
          className="[&_td]:py-3"
          aria-busy={loading}
        >
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                <ExportSelectionHeader
                  rows={visible}
                  selection={selection}
                  disabled={loading}
                />
                {group.headers.map((header) => {
                  const sort = sortHeaders[header.column.id];
                  const label = flexRender(
                    header.column.columnDef.header,
                    header.getContext(),
                  );
                  return (
                    <TableHead
                      key={header.id}
                      scope="col"
                      aria-sort={sort?.direction}
                      data-column-priority={columnPriorities[header.column.id]}
                      className={
                        header.column.id === "Actions" ? "text-right" : undefined
                      }
                    >
                      {header.isPlaceholder ? null : sort ? (
                        <SortHeaderButton sort={sort}>{label}</SortHeaderButton>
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
            {loading ? (
              <TableRow>
                <TableCell colSpan={columns.length + 1} className="p-4">
                  <Skeleton className="h-16" />
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={
                    selection.isSelected(row.original) ? "selected" : undefined
                  }
                  className="hover:bg-[var(--dash-raised)]"
                >
                  <ExportSelectionCell
                    row={row.original}
                    selection={selection}
                  />
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={
                        cell.column.id === "Actions"
                          ? "w-px text-right"
                          : "max-w-96 whitespace-normal wrap-anywhere text-xs text-muted-foreground"
                      }
                      data-column-priority={columnPriorities[cell.column.id]}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      )}
      {!error && (
        <TablePagination
          label="Models"
          page={current}
          pages={pages}
          onPage={setPage}
          compact
          pageSize={pageSize}
          onPageSize={changePageSize}
          summary={`${rows.length} models`}
          disabled={loading}
        />
      )}
    </section>
  );
}
