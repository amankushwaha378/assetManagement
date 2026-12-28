import { BellOff, Check, LoaderCircle } from "lucide-react";
import {
  SortHeaderButton,
  type HeaderSort,
} from "@/components/data-table/record-sort";
import { TablePagination } from "@/components/data-table/table-pagination";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatStatus } from "@/lib/record-format";
import { cn } from "@/lib/utils";
import { DashStatus } from "@/shared/stitch-status";
import {
  formatRelativeTime,
  shortDateTime,
  typeMeta,
} from "../lib/notification-display";
import type {
  NotificationRecord,
  ReadFilter,
  TypeFilter,
} from "../lib/notifications.types";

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
            : rows.map((item) => {
                const metaInfo =
                  typeMeta[item.notificationType] ?? typeMeta.SYSTEM;
                const Icon = metaInfo.icon;
                const isMarking = markingId === item.id;
                const localDate = new Date(item.createdAt).toLocaleString();
                const relativeDate = formatRelativeTime(item.createdAt);
                const formattedDate = shortDateTime.format(
                  new Date(item.createdAt),
                );
                const readAction = item.isRead ? (
                  <span
                    className="dash-mono inline-flex items-center gap-1 py-1"
                    title={
                      item.readAt
                        ? `Read ${new Date(item.readAt).toLocaleString()}`
                        : undefined
                    }
                  >
                    <Check className="size-3.5" aria-hidden="true" /> Read
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-row-action
                    disabled={isMarking}
                    onClick={() => onMarkRead(item.id)}
                  >
                    {isMarking ? (
                      <LoaderCircle
                        data-icon="inline-start"
                        className="animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Check data-icon="inline-start" aria-hidden="true" />
                    )}
                    Mark read
                  </Button>
                );

                return (
                  <TableRow
                    key={item.id}
                    className={cn(
                      "border-l-2",
                      item.isRead
                        ? "border-l-transparent hover:bg-[var(--dash-raised)]"
                        : "border-l-primary bg-[var(--dash-active-nav)]/45 hover:bg-[var(--dash-active-nav)]/70",
                    )}
                  >
                    <TableCell>
                      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 gap-y-1 py-0.5 @min-[36rem]/responsive-table:flex @min-[36rem]/responsive-table:gap-3">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "grid size-7 shrink-0 place-items-center rounded-md border @min-[36rem]/responsive-table:mt-0.5 @min-[36rem]/responsive-table:size-8",
                            metaInfo.surface,
                          )}
                        >
                          <Icon className="size-4" />
                        </span>
                        <div className="contents @min-[36rem]/responsive-table:grid @min-[36rem]/responsive-table:min-w-0 @min-[36rem]/responsive-table:flex-1 @min-[36rem]/responsive-table:gap-1">
                          <div className="flex min-w-0 items-start gap-1.5 self-center">
                            {!item.isRead && (
                              <span
                                className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary"
                                aria-label="Unread"
                              />
                            )}
                            <span
                              className={cn(
                                "text-[13px] leading-5 wrap-anywhere",
                                item.isRead ? "font-medium" : "font-semibold",
                              )}
                            >
                              {item.title}
                            </span>
                          </div>
                          <p className="max-w-[68ch] text-xs leading-4.5 text-muted-foreground wrap-anywhere @max-[36rem]/responsive-table:col-span-2">
                            {item.message}
                          </p>
                          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 @max-[36rem]/responsive-table:col-span-2 @min-[60rem]/responsive-table:hidden">
                            <DashStatus
                              label={formatStatus(item.notificationType)}
                              tone={metaInfo.tone}
                              uppercase
                            />
                            <time
                              dateTime={item.createdAt}
                              title={localDate}
                              className="dash-mono whitespace-normal!"
                            >
                              {relativeDate}
                              {relativeDate !== formattedDate &&
                                ` · ${formattedDate}`}
                            </time>
                          </div>
                          <div className="col-span-2 flex justify-end @min-[36rem]/responsive-table:hidden">
                            {readAction}
                          </div>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell data-column-priority="wide">
                      <DashStatus
                        label={formatStatus(item.notificationType)}
                        tone={metaInfo.tone}
                        uppercase
                      />
                    </TableCell>

                    <TableCell data-column-priority="wide">
                      <div className="grid gap-0.5">
                        <time
                          dateTime={item.createdAt}
                          title={localDate}
                          className="dash-mono text-foreground"
                        >
                          {relativeDate}
                        </time>
                        {relativeDate !== formattedDate && (
                          <span className="dash-mono">{formattedDate}</span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell data-column-priority="wide">
                      <DashStatus
                        label={item.isRead ? "Read" : "Unread"}
                        tone={item.isRead ? "neutral" : "info"}
                      />
                    </TableCell>

                    <TableCell
                      data-column-priority="medium"
                      className="text-right"
                    >
                      <div className="flex justify-end">{readAction}</div>
                    </TableCell>
                  </TableRow>
                );
              })}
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
