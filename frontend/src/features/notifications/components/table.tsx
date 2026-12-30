import { BellOff } from "lucide-react";
import {
  SortHeaderButton,
  type HeaderSort,
} from "@/components/data-table/record-sort";
import { TablePagination } from "@/components/data-table/table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  NotificationRecord,
  ReadFilter,
  TypeFilter,
} from "../lib/notifications.types";
import { NotificationRow } from "./row";

const columnPriorities = {
  Category: "wide",
  Received: "wide",
  Status: "wide",
  Actions: "medium",
} as const;

const headers = [
  "Notification",
  "Category",
  "Received",
  "Status",
  "Actions",
] as const;

export function NotificationsTable({
  rows,
  loading,
  page,
  pages,
  pageSize,
  total,
  readFilter,
  typeFilter,
  dateSort,
  markingId,
  onMarkRead,
  setPage,
  changePageSize,
}: {
  rows: NotificationRecord[];
  loading: boolean;
  page: number;
  pages: number;
  pageSize: number;
  total: number;
  readFilter: ReadFilter;
  typeFilter: TypeFilter;
  dateSort: HeaderSort;
  markingId: number | undefined;
  onMarkRead: (id: number) => void;
  setPage: (page: number) => void;
  changePageSize: (size: number) => void;
}) {
  return (
    <section
      className="dash-panel overflow-hidden"
      aria-label="Notification inbox"
    >
      <Table
        responsive
        className="@max-[36rem]/responsive-table:table-fixed"
        scrollLabel="Notifications"
        scrollKey={`${page}:${pageSize}:${readFilter}:${typeFilter}`}
        aria-busy={loading}
        empty={
          !loading && !rows.length ? (
            <div className="flex flex-col items-center gap-2 py-4">
              <span className="grid size-10 place-items-center rounded-md border bg-[var(--dash-inset)] text-muted-foreground">
                <BellOff className="size-5" aria-hidden="true" />
              </span>
              <p className="dash-title">
                {readFilter === "unread" && typeFilter === "ALL"
                  ? "You're all caught up"
                  : "No notifications found"}
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                {readFilter === "unread" && typeFilter === "ALL"
                  ? "New asset requests, approvals, and lifecycle alerts will appear here as they arrive."
                  : "Try clearing your active filters to see earlier notifications."}
              </p>
            </div>
          ) : undefined
        }
      >
        <caption className="sr-only">Notifications</caption>
        <TableHeader>
          <TableRow className="@min-[36rem]/responsive-table:hidden">
            <TableHead
              colSpan={headers.length}
              scope="col"
              aria-sort={dateSort.direction}
            >
              <SortHeaderButton sort={dateSort}>Received</SortHeaderButton>
            </TableHead>
          </TableRow>
          <TableRow className="@max-[36rem]/responsive-table:hidden">
            {headers.map((label) => (
              <TableHead
                key={label}
                scope="col"
                aria-sort={
                  label === "Received" ? dateSort.direction : undefined
                }
                data-column-priority={
                  columnPriorities[label as keyof typeof columnPriorities]
                }
                className={label === "Actions" ? "text-right" : undefined}
              >
                {label === "Received" ? (
                  <SortHeaderButton sort={dateSort}>{label}</SortHeaderButton>
                ) : (
                  label
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading
            ? Array.from({ length: 5 }, (_, index) => (
                <TableRow key={index}>
                  <TableCell>
                    <div className="flex items-start gap-3">
                      <Skeleton className="size-8 shrink-0 rounded-md" />
                      <div className="grid flex-1 gap-1.5">
                        <Skeleton className="h-4 w-full max-w-44" />
                        <Skeleton className="h-3.5 w-full max-w-md" />
                      </div>
                    </div>
                  </TableCell>
                  <TableCell data-column-priority="wide">
                    <Skeleton className="h-4 w-20 rounded-xs" />
                  </TableCell>
                  <TableCell data-column-priority="wide">
                    <Skeleton className="h-3.5 w-24" />
                  </TableCell>
                  <TableCell data-column-priority="wide">
                    <Skeleton className="h-4 w-14 rounded-xs" />
                  </TableCell>
                  <TableCell
                    data-column-priority="medium"
                    className="text-right"
                  >
                    <Skeleton className="ml-auto h-7 w-20 rounded-md" />
                  </TableCell>
                </TableRow>
              ))
            : rows.map((item) => (
                <NotificationRow
                  key={item.id}
                  item={item}
                  isMarking={markingId === item.id}
                  onMarkRead={() => onMarkRead(item.id)}
                />
              ))}
        </TableBody>
      </Table>

      <TablePagination
        compact
        label="Notifications"
        page={page}
        pages={pages}
        onPage={setPage}
        pageSize={pageSize}
        onPageSize={changePageSize}
        summary={`${total.toLocaleString()} ${total === 1 ? "notification" : "notifications"}`}
        disabled={loading}
      />
    </section>
  );
}
