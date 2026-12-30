import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useMemo, type MouseEvent } from "react";
import { ErrorState } from "@/components/common/feedback";
import { SortHeaderButton, type HeaderSort } from "@/components/data-table/record-sort";
import { TablePagination } from "@/components/data-table/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import { errorMessage } from "@/lib/api";
import type { AssignedAssetRow } from "../lib/my-assets.types";
import { getMyAssetColumns } from "./columns";

const columnPriorities: Partial<Record<string, "medium" | "wide">> = {
  Category: "wide",
  Condition: "wide",
  "Assigned Date": "wide",
  "Expected Return Date": "medium",
  "Closed Date": "medium",
};

const cellClasses: Partial<Record<string, string>> = {
  Category: "text-xs text-muted-foreground",
  Condition: "text-xs",
  "Assigned Date": "dash-mono",
  "Expected Return Date": "dash-mono",
  "Closed Date": "dash-mono",
  Actions: "w-px text-right",
};

export function MyAssetsTable({
  rows,
  view,
  filtering,
  page,
  setPage,
  loading,
  error,
  retry,
  sort,
  openDetails,
}: {
  rows: AssignedAssetRow[];
  view: "active" | "history";
  filtering: boolean;
  page: number;
  setPage: (page: number) => void;
  loading: boolean;
  error: Error | null;
  retry: () => void;
  sort: { name: HeaderSort; date: HeaderSort };
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
}) {
  const title = view === "active" ? "My Assigned Assets" : "Assignment History";
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const visible = useMemo(
    () => rows.slice((current - 1) * pageSize, current * pageSize),
    [rows, current, pageSize],
  );
  const columns = useMemo(() => getMyAssetColumns(view, openDetails), [view, openDetails]);
  const sortHeaders: Partial<Record<string, HeaderSort>> = {
    Asset: sort.name,
    "Assigned Date": sort.date,
  };
  const table = useReactTable({
    data: visible,
    columns,
    getRowId: (row) => String(row.id),
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
  });

  return (
    <section className="dash-panel overflow-hidden [&_[data-slot=table-cell]]:py-2" aria-label={title + " table"}>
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
            empty={!loading && !rows.length ? <p className="dash-title">{filtering ? "No matching assets" : view === "active" ? "No active assets" : "No past assignments"}</p> : undefined}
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
            summary={rows.length + (rows.length === 1 ? " asset" : " assets")}
            disabled={loading}
          />
        </>
      )}
    </section>
  );
}
