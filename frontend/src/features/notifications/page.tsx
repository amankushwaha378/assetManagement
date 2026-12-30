import { useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotifications,
} from "@/hooks/useNotifications";
import { errorMessage } from "@/lib/api";
import { NotificationsTable } from "./components/table";
import { NotificationsToolbar } from "./components/toolbar";
import type { ReadFilter, TypeFilter } from "./lib/notifications.types";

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

  function handleTypeFilterChange(next: TypeFilter) {
    setTypeFilter(next);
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
      <NotificationsToolbar
        readFilter={readFilter}
        onReadFilterChange={handleReadFilterChange}
        typeFilter={typeFilter}
        onTypeFilterChange={handleTypeFilterChange}
        unreadCount={unreadCount}
        markingAll={markAll.isPending}
        onMarkAllRead={markInboxRead}
        hasFilters={readFilter !== "all" || typeFilter !== "ALL" || sort.value !== "newest"}
        onReset={resetFilters}
      />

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
