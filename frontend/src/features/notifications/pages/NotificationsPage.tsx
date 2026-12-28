import { CheckCheck, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmAction, ErrorState } from "@/components/common/feedback";
import { useRecordSort } from "@/components/data-table/record-sort";
import { useTablePageSize } from "@/components/data-table/table-pagination";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api";
import {
  ResetFiltersButton,
  WorkflowChips,
  WorkflowFilter,
  WorkflowFilterBar,
} from "@/shared/workflow-ui";
import { NotificationsTable } from "../components/NotificationsTable";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotifications,
} from "../hooks/useNotifications";
import { typeOptions } from "../lib/notification-display";
import type { ReadFilter, TypeFilter } from "../lib/notifications.types";

export default function NotificationsPage() {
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

  const notificationsQuery = useNotifications(params);
  const unreadQuery = useUnreadNotifications();
  const markOne = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  async function markRead(id: number) {
    try {
      await markOne.mutateAsync(id);
      toast.success("Notification marked as read");
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function markInboxRead() {
    try {
      const { data } = await markAll.mutateAsync();
      toast.success(
        data.markedCount > 0
          ? `Marked ${data.markedCount} ${data.markedCount === 1 ? "notification" : "notifications"} as read`
          : "All notifications are already read",
      );
    } catch (error) {
      toast.error(errorMessage(error));
      throw error;
    }
  }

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
            onConfirm={markInboxRead}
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
        <NotificationsTable
          rows={rows}
          loading={loading}
          page={page}
          pages={pages}
          pageSize={pageSize}
          total={total}
          readFilter={readFilter}
          typeFilter={typeFilter}
          dateSort={sort.date}
          markingId={markOne.isPending ? markOne.variables : undefined}
          onMarkRead={(id) => void markRead(id)}
          setPage={setPage}
          changePageSize={changePageSize}
        />
      )}
    </div>
  );
}
