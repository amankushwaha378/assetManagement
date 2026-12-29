import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useMemo, type MouseEvent } from "react";
import { ErrorState } from "@/components/common/feedback";
import { SortHeaderButton, type HeaderSort } from "@/components/data-table/record-sort";
import { TablePagination } from "@/components/data-table/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import { errorMessage } from "@/lib/api";
import type { AssetRequest } from "@/features/requests/lib/requests.types";
import { getMyRequestColumns } from "./columns";

const priorities: Partial<Record<string, "medium" | "wide">> = {
  "Requested Model": "medium",
  Reason: "wide",
  "Submitted Date": "medium",
};
const cellClasses: Partial<Record<string, string>> = {
  Reason: "max-w-64 text-muted-foreground",
  "Submitted Date": "dash-mono",
  Actions: "w-px text-right",
};

export function MyRequestsTable({ userId, rows, page, setPage, loading, error, refresh, empty, nameSort, dateSort, onOpenDetails }: {
  userId: number;
  rows: AssetRequest[];
  page: number;
  setPage: (page: number) => void;
  loading: boolean;
  error: unknown;
  refresh: () => void;
  empty: string;
  nameSort: HeaderSort;
  dateSort: HeaderSort;
  onOpenDetails: (event: MouseEvent<HTMLButtonElement>, id: number) => void;
}) {
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const visible = useMemo(() => rows.slice((current - 1) * pageSize, current * pageSize), [rows, current, pageSize]);
  const columns = useMemo(() => getMyRequestColumns(userId, onOpenDetails), [userId, onOpenDetails]);
  const sorts: Partial<Record<string, HeaderSort>> = { Category: nameSort, "Submitted Date": dateSort };
  const table = useReactTable({ data: visible, columns, getRowId: (row) => String(row.id), getCoreRowModel: getCoreRowModel(), manualPagination: true });

  return (
    <section className="dash-panel overflow-hidden [&_[data-slot=table-cell]]:py-1.5" aria-label="My Request History table">
      {error ? (
        <div className="p-4"><ErrorState message={errorMessage(error)} retry={refresh} /></div>
      ) : (
        <>
          <Table
            responsive
            data-trailing-actions
            scrollLabel="My Request History rows"
            scrollKey={`${current}:${pageSize}`}
            aria-busy={loading}
            className="[&_td]:py-3"
            empty={!loading && !rows.length ? <p className="dash-title">{empty}</p> : undefined}
          >
            <TableHeader>
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id}>
                  {group.headers.map((header) => {
                    const sort = sorts[header.column.id];
                    const label = flexRender(header.column.columnDef.header, header.getContext());
                    return (
                      <TableHead key={header.id} scope="col" aria-sort={sort?.direction} data-column-priority={priorities[header.column.id]} className={header.column.id === "Actions" ? "text-right" : undefined}>
                        {sort ? <SortHeaderButton sort={sort}>{label}</SortHeaderButton> : label}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={columns.length} className="p-4"><Skeleton className="h-16" /></TableCell></TableRow>
              ) : table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="hover:bg-[var(--dash-raised)]">
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} data-column-priority={priorities[cell.column.id]} className={`text-xs ${cellClasses[cell.column.id] ?? ""}`}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination compact label="My Request History" page={current} pages={pages} onPage={setPage} pageSize={pageSize} onPageSize={changePageSize} summary={`${rows.length} ${rows.length === 1 ? "request" : "requests"}`} disabled={loading} />
        </>
      )}
    </section>
  );
}
