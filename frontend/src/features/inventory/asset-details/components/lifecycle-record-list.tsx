import { useState, type ReactNode } from "react";
import { EmptyState, ErrorState } from "@/components/common/feedback";
import { TablePagination } from "@/components/data-table/table-pagination";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api";
import type { UseQueryResult } from "@tanstack/react-query";

type LifecycleRecord = {
  reference: string;
  title: ReactNode;
  status: ReactNode;
  facts: { label: string; value: ReactNode }[];
  notes?: { label: string; value?: string | null }[];
};

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function lifecycleDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return (
    <time dateTime={value}>
      {Number.isNaN(date.getTime()) ? value : dateFormat.format(date)}
    </time>
  );
}

function LifecycleRecordCard({
  reference,
  title,
  status,
  facts,
  notes,
}: LifecycleRecord) {
  const visibleFacts = facts.filter(
    ({ value }) => value != null && value !== "",
  );
  const visibleNotes = notes?.filter(({ value }) => value?.trim()) ?? [];

  return (
    <article className="@container/lifecycle-card overflow-hidden rounded-lg border bg-card">
      <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4 py-3">
        <div className="grid min-w-0 flex-1 basis-32 gap-1">
          <span className="dash-mono wrap-anywhere">{reference}</span>
          <h3 className="text-sm leading-5 font-semibold wrap-anywhere">
            {title}
          </h3>
        </div>
        <div className="shrink-0">{status}</div>
      </header>
      {visibleFacts.length > 0 && (
        <dl className="grid gap-x-4 gap-y-3 border-t px-4 py-3 @min-[16rem]/lifecycle-card:grid-cols-2">
          {visibleFacts.map(({ label, value }) => (
            <div key={label} className="grid min-w-0 content-start gap-0.5">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-[13px] leading-5 wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {visibleNotes.length > 0 && (
        <dl className="grid gap-3 border-t bg-[var(--dash-inset)] px-4 py-3">
          {visibleNotes.map(({ label, value }) => (
            <div key={label} className="grid gap-1">
              <dt className="text-xs font-medium text-muted-foreground">
                {label}
              </dt>
              <dd className="text-[13px] leading-relaxed wrap-anywhere whitespace-pre-wrap">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}

export function LifecycleRecordList<T extends { id: number }>({
  title,
  query,
  empty,
  describe,
}: {
  title: string;
  query: UseQueryResult<T[]>;
  empty: string;
  describe: (row: T) => LifecycleRecord;
}) {
  const [page, setPage] = useState(1);
  const { pageSize, changePageSize } = useTablePageSize(setPage, 5);
  if (query.isError)
    return (
      <ErrorState
        message={errorMessage(query.error)}
        retry={() => void query.refetch()}
      />
    );
  if (query.isPending)
    return (
      <Skeleton
        className="h-24"
        aria-label={`Loading ${title.toLowerCase()}`}
      />
    );

  const rows = query.data;
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  if (!rows.length) return <EmptyState title={empty} />;

  return (
    <>
      <ol className="grid gap-3">
        {rows.slice((current - 1) * pageSize, current * pageSize).map((row) => (
          <li key={row.id} className="min-w-0">
            <LifecycleRecordCard {...describe(row)} />
          </li>
        ))}
      </ol>
      {rows.length > 5 && (
        <TablePagination
          compact
          label={title}
          page={current}
          pages={pages}
          onPage={setPage}
          pageSize={pageSize}
          onPageSize={changePageSize}
          summary={`${rows.length} records`}
        />
      )}
    </>
  );
}
