import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { EmptyState, ErrorState } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { auditChanges } from "@/lib/audit-values";
import { errorMessage } from "@/lib/api";
import { UserProfileLink } from "@/shared/user-profile-link";
import { assetActivityQuery } from "@/features/audit/api/audit";
import { formatStatus } from "@/lib/record-format";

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

const eventTime = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

export function ActivityHistory({ assetId }: { assetId: string }) {
  const [page, setPage] = useState(1);
  const history = useQuery(assetActivityQuery(assetId, page));
  const events = history.data?.data.events ?? [];
  return (
    <>
      {history.isError ? (
        <ErrorState
          message={errorMessage(history.error)}
          retry={() => void history.refetch()}
        />
      ) : history.isPending ? (
        <Skeleton className="h-20" aria-label="Loading activity log" />
      ) : events.length ? (
        <ol className="ml-1.5 grid gap-3 border-l pl-4">
          {events.map((event) => {
            const changes = auditChanges(event);
            return (
              <li key={event.id} className="relative min-w-0">
                <span
                  className="absolute top-4 -left-[21px] size-2.5 rounded-full border-2 border-background"
                  style={{
                    backgroundColor:
                      eventColors[event.eventType] ?? "var(--dash-retired)",
                  }}
                  aria-hidden="true"
                />
                <article className="overflow-hidden rounded-lg border bg-card">
                  <div className="grid gap-1 px-3 py-3">
                    <h3 className="text-sm font-semibold">
                      {formatStatus(event.eventType)}
                    </h3>
                    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-muted-foreground wrap-anywhere">
                      <UserProfileLink
                        userId={event.actorId}
                        label={event.actorName}
                      />
                      <time dateTime={event.createdAt}>
                        {eventTime.format(new Date(event.createdAt))} UTC
                      </time>
                    </p>
                    {event.description && (
                      <p className="mt-1 text-[13px] leading-relaxed wrap-anywhere">
                        {event.description}
                      </p>
                    )}
                  </div>
                  {changes.length > 0 && (
                    <dl className="grid gap-2 border-t bg-[var(--dash-inset)] px-3 py-2.5">
                      {changes.map(({ key, label, before, after }) => (
                        <div key={key} className="grid gap-0.5 wrap-anywhere">
                          <dt className="text-xs text-muted-foreground">
                            {label}
                          </dt>
                          <dd className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-xs leading-5">
                            {before !== undefined && (
                              <>
                                <span className="text-muted-foreground">
                                  {before}
                                </span>
                                <ArrowRight
                                  aria-hidden="true"
                                  className="size-3 self-center text-muted-foreground"
                                />
                                <span className="sr-only"> to </span>
                              </>
                            )}
                            <span className="font-medium">
                              {after ?? "No value recorded"}
                            </span>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </article>
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyState title="No activity recorded for this asset." />
      )}
      {history.isSuccess &&
        events.length > 0 &&
        (history.data.meta?.totalPages ?? 1) > 1 && (
          <nav
            aria-label="Activity log pages"
            className="flex gap-2 border-t pt-3"
          >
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
