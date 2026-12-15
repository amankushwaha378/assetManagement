import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ErrorState } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { auditChanges, formatAuditChange } from "@/lib/audit-values";
import { errorMessage } from "@/lib/api";
import { UserProfileLink } from "@/shared/user-profile-link";
import { assetActivityQuery } from "@/features/audit/api/audit";
import { DetailPanel } from "./asset-detail-panels";
import { formatStatus } from "@/lib/record-format";

export function ActivityHistory({ assetId }: { assetId: string }) {
  const [page, setPage] = useState(1);
  const history = useQuery(assetActivityQuery(assetId, page));
  const events = history.data?.data.events ?? [];
  const total = history.data?.meta?.total;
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
    <DetailPanel
      title="Activity History"
      adornment={
        total !== undefined && <span className="dash-mono">{total} {total === 1 ? "event" : "events"}</span>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <div key={page} className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-5 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          role="region" aria-label="Activity events" tabIndex={0}>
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
            <p className="text-xs text-muted-foreground">
              No activity recorded for this asset.
            </p>
          )}
        </div>
        {history.isSuccess && events.length > 0 && (history.data.meta?.totalPages ?? 1) > 1 && (
          <nav aria-label="Activity history pages" className="flex shrink-0 gap-2 border-t px-5 py-2">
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
      </div>
    </DetailPanel>
  );
}
