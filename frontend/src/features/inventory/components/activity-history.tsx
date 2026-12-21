import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { EmptyState, ErrorState } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { auditChanges, formatAuditChange } from "@/lib/audit-values";
import { errorMessage } from "@/lib/api";
import { UserProfileLink } from "@/shared/user-profile-link";
import { assetActivityQuery } from "@/features/audit/api/audit";
import { formatStatus } from "@/lib/record-format";

export function ActivityHistory({ assetId }: { assetId: string }) {
  const [page, setPage] = useState(1);
  const history = useQuery(assetActivityQuery(assetId, page));
  const events = history.data?.data.events ?? [];
  const eventColors: Record<string, string> = {
    CREATED: "var(--dash-available)",
    ASSIGNED: "var(--dash-assigned)",
    RETURNED: "var(--dash-available)",
    TRANSFERRED: "var(--dash-brand)",
    REPAIRED: "var(--dash-available)",
    DAMAGED: "var(--dash-warning)",
    REPORTED_LOST: "var(--dash-lost)",
    STATUS_CHANGED: "var(--dash-warning)",
    RETIRED: "var(--dash-retired)",
  };
  return (
    <>
      {history.isError ? (
        <ErrorState
          message={errorMessage(history.error)}
          retry={() => void history.refetch()}
        />
      ) : history.isPending ? (
        <Skeleton className="h-20" />
      ) : events.length ? (
        <ol className="ml-2 flex flex-col gap-4 border-l pl-5">
          {events.map((event) => {
            const change = auditChanges(event).map(formatAuditChange).join(" · ");
            return (
              <li key={event.id} className="relative grid gap-0.5">
                <span
                  className="absolute top-1 -left-[25px] size-2.5 rounded-full border-2 border-card"
                  style={{
                    backgroundColor:
                      eventColors[event.eventType] ?? "var(--dash-retired)",
                  }}
                  aria-hidden="true"
                />
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px]">
                    {formatStatus(event.eventType)}
                  </span>
                  <time className="dash-mono" dateTime={event.createdAt}>
                    {event.createdAt.slice(0, 10)}{" "}
                    {event.createdAt.slice(11, 16)} UTC
                  </time>
                </div>
                {event.description && (
                  <p className="break-words text-xs text-muted-foreground">
                    {event.description}
                  </p>
                )}
                <p className="dash-mono wrap-anywhere">
                  <UserProfileLink userId={event.actorId} label={event.actorName} />
                  {change && ` · ${change}`}
                </p>
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyState title="No activity recorded for this asset." />
      )}
      {history.isSuccess && events.length > 0 && (history.data.meta?.totalPages ?? 1) > 1 && (
        <nav aria-label="Activity log pages" className="flex gap-2 border-t pt-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            Newer
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= (history.data.meta?.totalPages ?? 1)}
            onClick={() => setPage(page + 1)}
          >
            Older
          </Button>
        </nav>
      )}
    </>
  );
}
