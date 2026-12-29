import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useMemo, type MouseEvent } from "react";
import { ErrorState } from "@/components/common/feedback";
import { SortHeaderButton, type HeaderSort } from "@/components/data-table/record-sort";
import { TablePagination } from "@/components/data-table/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import { errorMessage } from "@/lib/api";
import type { AssignmentRow } from "../lib/assignments.types";
import { getAssignmentColumns } from "./columns";

const columnPriorities: Partial<Record<string, "medium" | "wide">> = {
  Asset: "medium",
  "Assigned Date": "wide",
  "Expected Return Date": "medium",
};

export function AssignmentsTable({
  rows, page, setPage, loading, error, retry, sort, today, openDetails,
}: {
  rows: AssignmentRow[];
  page: number;
  setPage: (page: number) => void;
  loading: boolean;
  error: Error | null;
  retry: () => void;
  sort: { name: HeaderSort; date: HeaderSort; due: HeaderSort };
  today: string;
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
}) {
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const visible = useMemo(
    () => rows.slice((current - 1) * pageSize, current * pageSize),
    [rows, current, pageSize],
  );
  const columns = useMemo(() => getAssignmentColumns(today, openDetails), [today, openDetails]);
  const sortHeaders: Partial<Record<string, HeaderSort>> = {
    Asset: sort.name,
    "Assigned Date": sort.date,
    "Expected Return Date": sort.due,
  };
  const table = useReactTable({
    data: visible,
    columns,
    getRowId: (row) => String(row.id),
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
  });

  return (
    <section className="dash-panel overflow-hidden" aria-label="Assignments table">
      {error ? (
        <div className="p-4">
          <ErrorState message={errorMessage(error)} retry={retry} />
        </div>
      ) : (
        <>
          <Table
            responsive
            data-trailing-actions
            scrollLabel="Assignments rows"
            scrollKey={`${current}:${pageSize}`}
            empty={!loading && !rows.length ? <p className="dash-title">No matching assignments</p> : undefined}
            aria-busy={loading}
          >
            <TableHeader>
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id}>
                  {group.headers.map((header) => {
                    const columnId = header.column.id;
                    const sort = sortHeaders[columnId];
                    const label = flexRender(header.column.columnDef.header, header.getContext());
                    return (
                      <TableHead
                        key={header.id}
                        scope="col"
                        aria-sort={sort?.direction}
                        data-column-priority={columnPriorities[columnId]}
                        className={columnId === "Actions" ? "text-right" : undefined}
                      >
                        {sort ? <SortHeaderButton sort={sort}>{label}</SortHeaderButton> : label}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={columns.length} className="p-4">
                    <Skeleton className="h-16" />
                  </TableCell>
                </TableRow>
              ) : table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="hover:bg-[var(--dash-raised)]">
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      data-column-priority={columnPriorities[cell.column.id]}
                      className={cell.column.id === "Actions" ? "w-px text-right" : undefined}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            label="Assignments"
            page={current}
            pages={pages}
            onPage={setPage}
            compact
            pageSize={pageSize}
            onPageSize={changePageSize}
            summary={`${rows.length} assignments`}
            disabled={loading}
          />
        </>
      )}
    </section>
  );
}
