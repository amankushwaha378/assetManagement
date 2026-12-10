import { ConfirmRecordAction } from "@/shared/record-action";
import { RecordList, type Row } from "@/shared/record-list";

function date(row: Row) {
  const value = row.createdAt;
  return typeof value === "string" ? <time dateTime={value}>{new Date(value).toLocaleString()}</time> : "—";
}

export function Notifications() {
  return <RecordList title="Notifications" endpoint="/notifications" columns={[
    { key: "title", title: "Title" }, { key: "message", title: "Message" }, { key: "createdAt", title: "Received Date", format: date },
    { key: "isRead", title: "Status", format: (row) => row.isRead ? "Read" : "Unread" },
  ]} headerActions={<ConfirmRecordAction label="Mark all read" description="Mark all your notifications as read?" method="PATCH" endpoint="/notifications/read-all" />}
    rowActions={(row) => !row.isRead && <ConfirmRecordAction label="Mark read" description="Mark this notification as read?" method="PATCH" endpoint={`/notifications/${row.id}/read`} />} />;
}
