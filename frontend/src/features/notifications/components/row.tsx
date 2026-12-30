import { Check, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { formatStatus } from "@/lib/record-format";
import { cn } from "@/lib/utils";
import { DashStatus } from "@/shared/stitch-status";
import { formatRelativeTime, shortDateTime, typeMeta } from "../lib/notification-display";
import type { NotificationRecord } from "../lib/notifications.types";

export function NotificationRow({
  item,
  isMarking,
  onMarkRead,
}: {
  item: NotificationRecord;
  isMarking: boolean;
  onMarkRead: () => void;
}) {
  const metaInfo = typeMeta[item.notificationType] ?? typeMeta.SYSTEM;
  const Icon = metaInfo.icon;
  const createdAt = new Date(item.createdAt);
  const localDate = createdAt.toLocaleString();
  const relativeDate = formatRelativeTime(item.createdAt);
  const formattedDate = shortDateTime.format(createdAt);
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
      className="pointer-coarse:min-h-11"
      disabled={isMarking}
      onClick={onMarkRead}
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
}
