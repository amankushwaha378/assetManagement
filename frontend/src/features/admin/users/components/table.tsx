import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useMemo, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ErrorState } from "@/components/common/feedback";
import { ExportSelectionCell, ExportSelectionHeader } from "@/components/data-table/export-selection";
import { SortHeaderButton, type HeaderSort } from "@/components/data-table/record-sort";
import { TablePagination } from "@/components/data-table/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { DirectoryUser } from "@/features/admin/users/lib/users.types";
import type { ExportSelection } from "@/hooks/use-export-selection";
import { errorMessage } from "@/lib/api";
import { directoryColumns, userDetailsHref } from "./columns";

const columnPriorities: Partial<Record<string, "medium" | "wide">> = {
  department: "medium",
  roles: "wide",
  created: "wide",
};

export function UsersTable({
  rows, viewerId, admin, sortHeaders, selection, page, pages, total,
  pageSize, onPage, onPageSize, loading, error, retry,
}: {
  rows: DirectoryUser[];
  viewerId: number;
  admin: boolean;
  sortHeaders: { employee: HeaderSort; created: HeaderSort };
  selection?: ExportSelection<DirectoryUser>;
  page: number;
  pages: number;
  total: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
  loading: boolean;
  error: unknown;
  retry: () => void;
}) {
  const navigate = useNavigate();
  const columns = useMemo(() => directoryColumns(admin, viewerId), [admin, viewerId]);
  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (row) => String(row.id),
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
  });

  function openRow(
  event: MouseEvent<HTMLTableRowElement>,
  row: DirectoryUser,
) {
  const target = event.target;

  if (event.defaultPrevented) {
    return;
  }

  if (!(target instanceof Element)) {
    return;
  }

  // Ignore clicks originating outside the row, such as portals.
  if (!event.currentTarget.contains(target)) {
    return;
  }

  // Ignore clicks on interactive elements.
  if (target.closest("a, button, input, label")) {
    return;
  }

  navigate(userDetailsHref(row), {
    state: { openedFromDetailLink: true },
  });
}

  return (
    <section className="dash-panel overflow-hidden" aria-label="Directory accounts" aria-busy={loading}>
      {error ? (
        <div className="p-4"><ErrorState message={errorMessage(error)} retry={retry} /></div>
      ) : (
        <>
          <Table
            responsive
            scrollLabel="Directory Accounts"
            scrollKey={`${page}:${pageSize}`}
            empty={!loading && !rows.length ? "No users match your filters" : undefined}
          >
            <caption className="sr-only">Directory Accounts</caption>
            <TableHeader>
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id}>
                  {selection && <ExportSelectionHeader rows={rows} selection={selection} disabled={loading} />}
                  {group.headers.map((header) => {
                    const id = header.column.id;
                    const sort = id === "employee" || id === "created" ? sortHeaders[id] : undefined;
                    const label = flexRender(header.column.columnDef.header, header.getContext());
                    return (
                      <TableHead
                        key={header.id}
                        scope="col"
                        aria-sort={sort?.direction}
                        data-column-priority={columnPriorities[id]}
                        className={id === "actions" ? "text-right" : undefined}
                      >
                        {sort ? <SortHeaderButton sort={sort}>{label}</SortHeaderButton> : label}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {loading ? Array.from({ length: 4 }, (_, index) => (
                <TableRow key={index}>
                  {selection && <TableCell />}
                  {table.getVisibleLeafColumns().map((column) => (
                    <TableCell key={column.id} data-column-priority={columnPriorities[column.id]}>
                      <Skeleton className="h-4 w-12 max-w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              )) : table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  className="cursor-pointer hover:bg-[var(--dash-raised)]"
                  data-state={selection?.isSelected(row.original) ? "selected" : undefined}
                  onClick={(event) => openRow(event, row.original)}
                >
                  {selection && <ExportSelectionCell row={row.original} selection={selection} />}
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      data-column-priority={columnPriorities[cell.column.id]}
                      className={cell.column.id === "actions" ? "text-right" : undefined}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            compact
            label="Directory Accounts"
            page={page}
            pages={pages}
            onPage={onPage}
            pageSize={pageSize}
            onPageSize={onPageSize}
            summary={`${total} records`}
            disabled={loading}
          />
        </>
      )}
    </section>
  );
}
