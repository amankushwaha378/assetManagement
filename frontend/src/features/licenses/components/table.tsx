import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useMemo, type MouseEvent } from "react";
import { ErrorState } from "@/components/common/feedback";
import { SortHeaderButton, type HeaderSort } from "@/components/data-table/record-sort";
import { TablePagination } from "@/components/data-table/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import { errorMessage } from "@/lib/api";
import type { License } from "../lib/licenses.types";
import { getLicenseColumns } from "./columns";

const columnPriorities: Partial<Record<string, "medium" | "wide">> = {
  Vendor: "medium",
  "Total Seats": "medium",
  "Seats Used": "medium",
  "Purchase Date": "wide",
  "Expiry Date": "medium",
  Cost: "wide",
  "Added Date": "wide",
};

const cellClasses: Partial<Record<string, string>> = {
  "Software Name": "text-xs font-medium",
  Vendor: "text-xs text-muted-foreground",
  "Total Seats": "dash-mono",
  "Seats Used": "dash-mono",
  "Available Seats": "dash-mono",
  "Purchase Date": "dash-mono",
  "Expiry Date": "dash-mono",
  Cost: "dash-mono",
  "Added Date": "dash-mono",
  Actions: "w-px text-right",
};

export function LicensesTable({
  rows,
  page,
  setPage,
  loading,
  error,
  retry,
  sort,
  hasFilters,
  today,
  todayKey,
  canManage,
  openDetails,
}: {
  rows: License[];
  page: number;
  setPage: (page: number) => void;
  loading: boolean;
  error: Error | null;
  retry: () => void;
  sort: { name: HeaderSort; date: HeaderSort; due: HeaderSort };
  hasFilters: boolean;
  today: number;
  todayKey: string;
  canManage: boolean;
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
}) {
  const title = "License Inventory";
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const visible = useMemo(
    () => rows.slice((current - 1) * pageSize, current * pageSize),
    [rows, current, pageSize],
  );
  const columns = useMemo(() => getLicenseColumns(today, todayKey, canManage, openDetails), [today, todayKey, canManage, openDetails]);
  const sortHeaders: Partial<Record<string, HeaderSort>> = {
    "Software Name": sort.name,
    "Added Date": sort.date,
    "Expiry Date": sort.due,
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
            className="[&_td]:py-3"
            data-trailing-actions
            scrollLabel={title + " rows"}
            scrollKey={`${current}:${pageSize}`}
            empty={!loading && !rows.length ? <p className="dash-title">{hasFilters ? "No licenses match the active filters" : "No software licenses yet"}</p> : undefined}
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
            summary={`${rows.length} licenses`}
            disabled={loading}
          />
        </>
      )}
    </section>
  );
}
