import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useMemo, type MouseEvent } from "react";
import { ErrorState } from "@/components/common/feedback";
import { TablePagination } from "@/components/data-table/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import { errorMessage } from "@/lib/api";
import type { PolicyVersion } from "../lib/types";
import { getPolicyColumns } from "./columns";

export function PolicyTable({ rows, latestVersion, page, setPage, loading, error, retry, empty, onOpenVersion }: {
  rows: PolicyVersion[];
  latestVersion?: number;
  page: number;
  setPage: (page: number) => void;
  loading: boolean;
  error: unknown;
  retry: () => void;
  empty: string;
  onOpenVersion: (event: MouseEvent<HTMLButtonElement>, version: number) => void;
}) {
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const visible = useMemo(
    () => rows.slice((current - 1) * pageSize, current * pageSize),
    [rows, current, pageSize],
  );
  const columns = useMemo(() => getPolicyColumns(latestVersion, onOpenVersion), [latestVersion, onOpenVersion]);
  const table = useReactTable({
    data: visible,
    columns,
    getRowId: (row) => String(row.version),
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
  });

  return (
    <section className="dash-panel overflow-hidden" aria-label="Policy versions table">
      {error ? (
        <div className="p-4"><ErrorState message={errorMessage(error)} retry={retry} /></div>
      ) : (
        <>
          <Table
            responsive
            scrollLabel="Policy versions rows"
            scrollKey={`${current}:${pageSize}`}
            empty={!loading && !rows.length ? <p className="dash-title">{empty}</p> : undefined}
            className="[&_td]:py-3"
            aria-busy={loading}
          >
            <TableHeader>
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id}>
                  {group.headers.map((header) => (
                    <TableHead key={header.id} scope="col">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={columns.length} className="p-4"><Skeleton className="h-16" /></TableCell></TableRow>
              ) : table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="hover:bg-[var(--dash-raised)]">
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            compact
            label="Policy versions"
            page={current}
            pages={pages}
            onPage={setPage}
            pageSize={pageSize}
            onPageSize={changePageSize}
            summary={`${rows.length} versions`}
          />
        </>
      )}
    </section>
  );
}
