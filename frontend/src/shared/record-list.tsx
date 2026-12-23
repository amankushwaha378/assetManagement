import { useState, type ReactNode } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { DataTable, FilterBar } from "@/components/data-table/data-table";
import { ErrorState } from "@/components/common/feedback";
import { WorkflowHeader } from "@/shared/workflow-ui";
import { useTablePageSize } from "@/components/data-table/table-pagination";
import { api, errorMessage } from "@/lib/api";

export type Row = { id: number } & Record<string, unknown>;
export type Column = {
  title: string;
  key: string;
  format?: (row: Row) => ReactNode;
};

export function textValue(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : "—";
}

export function related(row: Row, key: string): Record<string, unknown> {
  const value = row[key];
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

export function person(row: Record<string, unknown>) {
  if (typeof row.firstName !== "string") return "—";
  return [row.firstName, row.lastName]
    .filter((name) => typeof name === "string")
    .join(" ");
}

export function RecordList({
  title,
  description,
  endpoint,
  columns,
  searchParam,
  filters,
  headerActions,
  rowActions,
  columnPriorities,
}: {
  title: string;
  description?: string;
  endpoint: string;
  columns: Column[];
  searchParam?: string;
  filters?: Record<string, string | number | boolean>;
  headerActions?: ReactNode;
  rowActions?: (row: Row) => ReactNode;
  columnPriorities?: Partial<Record<string, "medium" | "wide">>;
}) {
  const [page, setPage] = useState(1);
  const { search, searchInput } = useSearchFilter(setPage);
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const params = {
    ...filters,
    page,
    limit: pageSize,
    ...(searchParam ? { [searchParam]: search } : {}),
  };
  const result = useQuery({
    queryKey: [endpoint.slice(1), params],
    queryFn: ({ signal }) => api<Row[]>(endpoint, { params, signal }),
    placeholderData: keepPreviousData,
  });
  const allRows = result.data?.data ?? [];
  const meta = result.data?.meta;
  const tableColumns: ColumnDef<Row>[] = columns.map((column) => ({
    id: column.key,
    header: column.title,
    cell: ({ row }) =>
      column.format
        ? column.format(row.original)
        : textValue(row.original, column.key),
  }));
  if (rowActions)
    tableColumns.push({
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex justify-end gap-2">{rowActions(row.original)}</div>
      ),
    });
  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowHeader
        compact={Boolean(columnPriorities)}
        title={title}
        description={description}
      >
        {headerActions}
      </WorkflowHeader>
      <div className="grid min-w-0 gap-4">
        {searchParam && (
          <FilterBar search={searchInput.value} onSearch={searchInput.change} />
        )}
        {result.isError ? (
          <ErrorState
            message={errorMessage(result.error)}
            retry={() => void result.refetch()}
          />
        ) : (
          <DataTable
            caption={title}
            responsive={Boolean(columnPriorities)}
            columnPriorities={columnPriorities}
            columns={tableColumns}
            rows={
              meta
                ? allRows
                : allRows.slice((page - 1) * pageSize, page * pageSize)
            }
            rowId={(row) => String(row.id)}
            page={page}
            pages={meta?.totalPages ?? Math.ceil(allRows.length / pageSize)}
            pageSize={pageSize}
            onPageSize={changePageSize}
            total={meta?.total ?? allRows.length}
            onPage={setPage}
            loading={result.isPending || result.isPlaceholderData}
          />
        )}
      </div>
    </div>
  );
}
