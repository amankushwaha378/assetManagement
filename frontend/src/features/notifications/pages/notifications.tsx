import {
  SortHeaderButton,
  useRecordSort,
} from "@/components/data-table/record-sort";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeftRight,
  BadgeCheck,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  ClipboardList,
  Clock,
  LoaderCircle,
  PackageCheck,
  RotateCcw,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmAction, ErrorState } from "@/components/common/feedback";
import {
  TablePagination,
  useTablePageSize,
} from "@/components/data-table/table-pagination";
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
import { api, errorMessage } from "@/lib/api";
import { formatStatus } from "@/lib/record-format";
import { cn } from "@/lib/utils";
import { DashStatus } from "@/shared/stitch-status";
import {
  ResetFiltersButton,
  WorkflowChips,
  WorkflowFilter,
  WorkflowFilterBar,
} from "@/shared/workflow-ui";

type NotificationType =
  | "REQUEST"
  | "APPROVAL"
  | "ASSIGNMENT"
  | "RETURN"
  | "DAMAGE"
  | "MAINTENANCE"
  | "TRANSFER"
  | "REMINDER"
  | "SYSTEM";

type ReadFilter = "all" | "unread" | "read";
type TypeFilter = "ALL" | NotificationType;
type StatusTone = "warning" | "info" | "positive" | "neutral" | "danger";

interface NotificationRecord {
  id: number;
  userId: number;
  title: string;
  message: string;
  notificationType: NotificationType;
  isRead: boolean;
  createdAt: string;
  readAt: string | null;
}

const typeMeta: Record<
  NotificationType,
  { icon: LucideIcon; tone: StatusTone; surface: string }
> = {
  REQUEST: {
    icon: ClipboardList,
    tone: "info",
    surface:
      "bg-[var(--info-surface)] text-[var(--info-text)] border-[var(--dash-info-border)]",
  },
  APPROVAL: {
    icon: BadgeCheck,
    tone: "positive",
    surface:
      "bg-[var(--positive-surface)] text-[var(--positive-text)] border-transparent",
  },
  ASSIGNMENT: {
    icon: PackageCheck,
    tone: "info",
    surface:
      "bg-[var(--info-surface)] text-[var(--info-text)] border-[var(--dash-info-border)]",
  },
  RETURN: {
    icon: RotateCcw,
    tone: "warning",
    surface:
      "bg-[var(--warning-surface)] text-[var(--warning-text)] border-[var(--dash-warning-border)]",
  },
  DAMAGE: {
    icon: AlertTriangle,
    tone: "danger",
    surface:
      "bg-[var(--danger-surface)] text-[var(--danger-text)] border-transparent",
  },
  MAINTENANCE: {
    icon: Wrench,
    tone: "warning",
    surface:
      "bg-[var(--warning-surface)] text-[var(--warning-text)] border-[var(--dash-warning-border)]",
  },
  TRANSFER: {
    icon: ArrowLeftRight,
    tone: "info",
    surface:
      "bg-[var(--info-surface)] text-[var(--info-text)] border-[var(--dash-info-border)]",
  },
  REMINDER: {
    icon: Clock,
    tone: "warning",
    surface:
      "bg-[var(--warning-surface)] text-[var(--warning-text)] border-[var(--dash-warning-border)]",
  },
  SYSTEM: {
    icon: Bell,
    tone: "neutral",
    surface: "bg-muted text-muted-foreground border-border",
  },
};

const typeOptions: ReadonlyArray<{ value: TypeFilter; label: string }> = [
  { value: "ALL", label: "All" },
  ...(Object.keys(typeMeta) as NotificationType[]).map((type) => ({
    value: type,
    label: formatStatus(type),
  })),
];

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

const shortDateTime = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatRelativeTime(iso: string): string {
  const timestamp = new Date(iso).getTime();
  if (Number.isNaN(timestamp)) return "";
  const diffSeconds = Math.round((timestamp - Date.now()) / 1000);
  const absSeconds = Math.abs(diffSeconds);

  if (absSeconds < 60) return "Just now";
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (absSeconds < 3600)
    return rtf.format(Math.round(diffSeconds / 60), "minute");
  if (absSeconds < 86_400)
    return rtf.format(Math.round(diffSeconds / 3600), "hour");
  if (absSeconds < 604_800)
    return rtf.format(Math.round(diffSeconds / 86_400), "day");
  return shortDateTime.format(new Date(timestamp));
}

export function Notifications() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const [readFilter, setReadFilter] = useState<ReadFilter>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const { pageSize, changePageSize } = useTablePageSize(setPage);

  const params = {
    sort: sort.value,
    page,
    limit: pageSize,
    isRead: readFilter === "all" ? undefined : readFilter === "read",
    type: typeFilter === "ALL" ? undefined : typeFilter,
  };

  const notificationsQuery = useQuery({
    queryKey: ["notifications", params],
    queryFn: ({ signal }) =>
      api<NotificationRecord[]>("/notifications", { params, signal }),
    placeholderData: keepPreviousData,
  });

  const unreadQuery = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: ({ signal }) =>
      api<{ unreadCount: number }>("/notifications/unread-count", { signal }),
  });

  const markOne = useMutation({
    mutationFn: (id: number) =>
      api<NotificationRecord>(`/notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("Notification marked as read");
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
  });

  const markAll = useMutation({
    mutationFn: () =>
      api<{ markedCount: number }>("/notifications/read-all", {
        method: "PATCH",
      }),
    onSuccess: async ({ data }) => {
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success(
        data.markedCount > 0
          ? `Marked ${data.markedCount} ${data.markedCount === 1 ? "notification" : "notifications"} as read`
          : "All notifications are already read",
      );
    },
    onError: (error) => {
      toast.error(errorMessage(error));
    },
  });

  const rows = notificationsQuery.data?.data ?? [];
  const meta = notificationsQuery.data?.meta;
  const total = meta?.total ?? rows.length;
  const pages = meta?.totalPages ?? 1;
  const unreadCount = unreadQuery.data?.data.unreadCount ?? 0;
  const loading =
    notificationsQuery.isPending || notificationsQuery.isPlaceholderData;

  function handleReadFilterChange(next: ReadFilter) {
    setReadFilter(next);
    setPage(1);
  }

  function handleTypeFilterChange(next: string) {
    setTypeFilter(next as TypeFilter);
    setPage(1);
  }

  function resetFilters() {
    setReadFilter("all");
    setTypeFilter("ALL");
    sort.onChange("newest");
  }

  return (
    <div className="grid min-w-0 gap-5">
      <h1 className="sr-only">Notifications</h1>
      <WorkflowFilterBar
        responsive
        label="Notification filters"
        chips={
          <WorkflowChips
            segmented
            label="Read status"
            value={readFilter}
            change={handleReadFilterChange}
            items={[
              { value: "all", label: "All" },
              {
                value: "unread",
                label: "Unread",
                count: unreadCount,
                color: unreadCount > 0 ? "var(--dash-brand)" : undefined,
              },
              { value: "read", label: "Read" },
            ]}
          />
        }
        actions={
          <ConfirmAction
            title="Mark all read"
            description="Mark all unread notifications in your inbox as read?"
            confirmLabel="Mark all read"
            onConfirm={() => markAll.mutateAsync().then(() => undefined)}
            trigger={
              <Button
                type="button"
                variant="outline"
                className="max-lg:h-8 max-lg:px-2 max-lg:text-xs pointer-coarse:min-h-11"
                disabled={unreadCount === 0 || markAll.isPending}
              >
                {markAll.isPending ? (
                  <LoaderCircle
                    data-icon="inline-start"
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCheck data-icon="inline-start" aria-hidden="true" />
                )}
                Mark all read
              </Button>
            }
          />
        }
      >
        <WorkflowFilter
          label="Category"
          value={typeFilter}
          resetValue="ALL"
          onChange={handleTypeFilterChange}
          options={typeOptions}
        />
        <ResetFiltersButton
          disabled={
            readFilter === "all" &&
            typeFilter === "ALL" &&
            sort.value === "newest"
          }
          onReset={resetFilters}
        />
      </WorkflowFilterBar>

      {notificationsQuery.isError ? (
        <ErrorState
          message={errorMessage(notificationsQuery.error)}
          retry={() => void notificationsQuery.refetch()}
        />
      ) : (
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
                  aria-sort={sort.date.direction}
                >
                  <SortHeaderButton sort={sort.date}>Received</SortHeaderButton>
                </TableHead>
              </TableRow>
              <TableRow className="@max-[36rem]/responsive-table:hidden">
                {headers.map((label) => (
                  <TableHead
                    key={label}
                    scope="col"
                    aria-sort={
                      label === "Received" ? sort.date.direction : undefined
                    }
                    data-column-priority={
                      columnPriorities[label as keyof typeof columnPriorities]
                    }
                    className={label === "Actions" ? "text-right" : undefined}
                  >
                    {label === "Received" ? (
                      <SortHeaderButton sort={sort.date}>
                        {label}
                      </SortHeaderButton>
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
                    const isMarking =
                      markOne.isPending && markOne.variables === item.id;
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
                        onClick={() => markOne.mutate(item.id)}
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
                                    item.isRead
                                      ? "font-medium"
                                      : "font-semibold",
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
      )}
    </div>
  );
}
