import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useMemo, type MouseEvent } from "react";
import { ErrorState } from "@/components/common/feedback";
import { SortHeaderButton, type HeaderSort } from "@/components/data-table/record-sort";
import { TablePagination } from "@/components/data-table/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import { errorMessage } from "@/lib/api";
import type { User } from "@/shared/auth/lib/auth.types";
import { stages, type Stage } from "../lib/return-status";
import type { ReturnRow } from "../lib/returns.types";
import { getReturnColumns } from "./columns";

const columnPriorities: Partial<Record<string, "medium" | "wide">> = {
  Asset: "medium",
  Reason: "wide",
  "Initiated Date": "wide",
  "Expected Return Date": "medium",
};

const cellClasses: Partial<Record<string, string>> = {
  Reason: "max-w-56",
  "Expected Return Date": "dash-mono",
  "Initiated Date": "dash-mono",
  Actions: "w-px text-right",
};

export function ReturnsTable({
  user,
  status,
  rows,
  page,
  setPage,
  loading,
  error,
  retry,
  sort,
  today,
  openDetails,
  fallbackFocus,
}: {
  user: User;
  status: Stage | "open";
  rows: ReturnRow[];
  page: number;
  setPage: (page: number) => void;
  loading: boolean;
  error: Error | null;
  retry: () => void;
  sort: { name: HeaderSort; date: HeaderSort; due: HeaderSort };
  today: string;
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
  fallbackFocus: () => void;
}) {
  const title = status === "open" ? "Open Returns Queue" : stages[status].title;
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const visible = useMemo(
    () => rows.slice((current - 1) * pageSize, current * pageSize),
    [rows, current, pageSize],
  );
  const columns = useMemo(
    () => getReturnColumns(user, today, openDetails, fallbackFocus),
    [user, today, openDetails, fallbackFocus],
  );
  const sortHeaders: Partial<Record<string, HeaderSort>> = {
    Asset: sort.name,
    "Initiated Date": sort.date,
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
    <section className="dash-panel overflow-hidden" aria-label={title + " table"}>
      {error ? (
        <div className="p-4">
          <ErrorState message={errorMessage(error)} retry={retry} />
        </div>
      ) : (
        <>
          <Table
            responsive
            data-trailing-actions
            scrollLabel={title + " rows"}
            scrollKey={`${current}:${pageSize}`}
            empty={
              !loading && !rows.length ? (
                <>
                  <p className="dash-title">No returns match your current filters</p>
                  <p className="text-xs text-muted-foreground">
                    Adjust the stage, department, or search to view matching return records.
                  </p>
                </>
              ) : undefined
            }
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
                      className={cellClasses[cell.column.id]}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            label={title}
            page={current}
            pages={pages}
            onPage={setPage}
            compact
            pageSize={pageSize}
            onPageSize={changePageSize}
            summary={`${rows.length} returns`}
            disabled={loading}
          />
        </>
      )}
    </section>
  );
}
