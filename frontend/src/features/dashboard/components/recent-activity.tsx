import { formatDistanceToNow } from "date-fns";
import {
  Archive, ArrowLeftRight, ClipboardCheck, Eye, FileWarning, IdCard, PackagePlus, RotateCcw,
  TriangleAlert, Wrench, type LucideIcon,
} from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button, buttonVariants } from "@/components/ui/button";
import { AuditEventDetails } from "@/features/audit/components/sheet/page";
import { assetModel } from "@/features/audit/lib/audit-format";
import type { AuditEvent } from "@/features/audit/lib/audit.types";
import { formatStatus } from "@/lib/record-format";
import { cn } from "@/lib/utils";

const activityIcons: Record<string, LucideIcon> = {
  CREATED: PackagePlus,
  ASSIGNED: IdCard,
  RETURNED: RotateCcw,
  TRANSFERRED: ArrowLeftRight,
  REPAIRED: Wrench,
  DAMAGED: FileWarning,
  REPORTED_LOST: TriangleAlert,
  RETIRED: Archive,
};

const activityDate = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "short",
});

export function RecentActivity({ events }: { events: AuditEvent[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);

  function restoreFocus() {
    if (detailTrigger.current?.isConnected) detailTrigger.current.focus();
    else document.getElementById("stitch-main")?.focus();
  }

  return (
    <section
      className="dash-panel"
      aria-labelledby="dashboard-activity-heading"
    >
      <header className="dash-panel-header px-3.5 sm:px-5">
        <h2
          id="dashboard-activity-heading"
          className="font-heading text-lg leading-tight font-semibold"
        >
          Recent activity
        </h2>
        <Link
          to="/audit"
          className={cn(
            buttonVariants({ variant: "link", size: "sm" }),
            "px-0",
          )}
        >
          Audit log
        </Link>
      </header>
      {events.length ? (
        <ul className="divide-y">
          {events.map((event) => {
            const Icon = activityIcons[event.eventType] ?? ClipboardCheck;
            const tag = event.assetTag;
            const date = new Date(event.createdAt);
            const label = formatStatus(event.eventType);
            return (
              <li
                key={event.id}
                className="flex min-w-0 items-center gap-3 px-3.5 py-3.5 sm:px-5"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-sm leading-snug font-semibold"
                    title={event.description || undefined}
                  >
                    {assetModel(event)}{" "}
                    <span className="font-normal text-muted-foreground">
                      · {label}
                    </span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap gap-x-1 text-xs text-muted-foreground">
                    <span className="wrap-anywhere">{event.actorName}</span>
                    <span aria-hidden="true">·</span>
                    <time
                      dateTime={event.createdAt}
                      title={activityDate.format(date)}
                    >
                      {formatDistanceToNow(date, { addSuffix: true })}
                    </time>
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground pointer-coarse:size-11"
                  aria-label={
                    "View " + label.toLowerCase() + " activity for " + tag
                  }
                  aria-haspopup="dialog"
                  title={`View audit event for ${tag}`}
                  onClick={(click) => {
                    detailTrigger.current = click.currentTarget;
                    setSelectedId(event.id);
                  }}
                >
                  <Eye className="size-4" aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-5 py-8 text-center text-sm text-muted-foreground">
          No recent asset activity.
        </p>
      )}
      <AuditEventDetails
        event={events.find((event) => event.id === selectedId)}
        close={() => setSelectedId(null)}
        restoreFocus={restoreFocus}
      />
    </section>
  );
}
