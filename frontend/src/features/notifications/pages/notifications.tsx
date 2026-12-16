import { ConfirmRecordAction } from "@/shared/record-action";
import { RecordList, textValue, type Row } from "@/shared/record-list";

const columnPriorities = { message: "medium", createdAt: "medium" } as const;

function date(row: Row, wrap = false) {
  const value = row.createdAt;
  return typeof value === "string" ? <time dateTime={value} style={wrap ? { whiteSpace: "normal" } : undefined}>{new Date(value).toLocaleString()}</time> : "—";
}

export function Notifications() {
  return <RecordList title="Notifications" endpoint="/notifications" columnPriorities={columnPriorities} columns={[
    { key: "title", title: "Title", format: (row) => <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 wrap-anywhere">
      <span className="font-medium">{textValue(row, "title")}</span>
      <p className="text-xs text-muted-foreground @min-[36rem]/responsive-table:hidden">{textValue(row, "message")}</p>
      <p className="dash-mono @min-[36rem]/responsive-table:hidden">{date(row, true)}</p>
    </div> }, { key: "message", title: "Message" }, { key: "createdAt", title: "Received Date", format: date },
    { key: "isRead", title: "Status", format: (row) => row.isRead ? "Read" : "Unread" },
  ]} headerActions={<ConfirmRecordAction label="Mark all read" description="Mark all your notifications as read?" method="PATCH" endpoint="/notifications/read-all" />}
    rowActions={(row) => !row.isRead && <ConfirmRecordAction label="Mark read" description="Mark this notification as read?" method="PATCH" endpoint={`/notifications/${row.id}/read`} />} />;
}
