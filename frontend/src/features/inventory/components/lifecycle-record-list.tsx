import { useState, type ComponentProps } from "react";
import { EmptyState, ErrorState } from "@/components/common/feedback";
import { TablePagination, useTablePageSize } from "@/components/data-table/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api";
import { DetailSection } from "@/shared/asset-ui";
import type { useRecords } from "@/shared/workflow-ui";

export function LifecycleRecordList<T extends { id: number }>({
  title,
  query,
  empty,
  describe,
}: {
  title: string;
  query: ReturnType<typeof useRecords<T>>;
  empty: string;
  describe: (row: T) => ComponentProps<typeof DetailSection>;
}) {
  const [page, setPage] = useState(1);
  const { pageSize, changePageSize } = useTablePageSize(setPage, 5);
  if (query.isError)
    return <ErrorState message={errorMessage(query.error)} retry={() => void query.refetch()} />;
  if (query.isPending)
    return <Skeleton className="h-24" aria-label={`Loading ${title.toLowerCase()}`} />;

  const rows = query.data;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  if (!rows.length) return <EmptyState title={empty} />;

  return <>
    {rows.slice((current - 1) * pageSize, current * pageSize).map((row) => (
      <DetailSection key={row.id} {...describe(row)} />
    ))}
    {rows.length > 5 && (
      <TablePagination compact label={title} page={current} pages={pages} onPage={setPage}
        pageSize={pageSize} onPageSize={changePageSize} summary={`${rows.length} records`} />
    )}
  </>;
}
