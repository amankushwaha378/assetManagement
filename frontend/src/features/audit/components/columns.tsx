import type { ColumnDef } from "@tanstack/react-table";
import type { MouseEvent } from "react";
import { auditChanges, formatAuditChange } from "@/lib/audit-values";
import { formatStatus } from "@/lib/record-format";
import { AssetIdentity } from "@/shared/asset-ui";
import { RowDetailButton } from "@/shared/row-action";
import { DashStatus } from "@/shared/stitch-status";
import { assetModel, eventCode, eventTones, utcStamp } from "../lib/audit-format";
import type { AuditEvent } from "../lib/audit.types";

export function getAuditColumns(
  onInspect: (event: MouseEvent<HTMLButtonElement>, id: number) => void,
): ColumnDef<AuditEvent>[] {
  return [
    {
      id: "createdAt",
      header: () => (
        <>
          <span className="@min-[36rem]/responsive-table:hidden">
            Date (UTC)
          </span>
          <span className="hidden @min-[36rem]/responsive-table:inline">
            Timestamp (UTC)
          </span>
        </>
      ),
      cell: ({ row: { original: event } }) => (
        <>
          <span className="dash-mono block @min-[36rem]/responsive-table:hidden">
            {eventCode(event.id)}
          </span>
          <RowDetailButton
            data-row-action={undefined}
            aria-label={`Inspect ${eventCode(event.id)} at ${utcStamp(event.createdAt)} UTC`}
            className="cursor-pointer rounded-sm text-xs focus-visible:ring-2 focus-visible:ring-ring"
            onClick={(click) => onInspect(click, event.id)}
          >
            <time className="inline-grid align-middle" dateTime={event.createdAt}>
              <span className="font-medium">{event.createdAt.slice(0, 10)}</span>
              <span className="dash-mono hidden @min-[36rem]/responsive-table:block">
                {event.createdAt.slice(11, 19)}
              </span>
            </time>
          </RowDetailButton>
        </>
      ),
    },
    {
      id: "eventType",
      header: "Event",
      cell: ({ row: { original: event } }) => (
        <div className="grid max-w-md justify-items-start gap-1">
          <DashStatus label={formatStatus(event.eventType)} tone={eventTones[event.eventType]} />
          <div className="hidden min-w-0 @min-[36rem]/responsive-table:block">
            <p className="line-clamp-2 wrap-anywhere text-xs text-muted-foreground">
              {event.description}
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "asset",
      header: "Asset",
      cell: ({ row: { original: event } }) => (
        <AssetIdentity label={assetModel(event)} tag={event.assetTag} />
      ),
    },
    {
      id: "actor",
      header: "Performed By",
      cell: ({ row: { original } }) => (
        <span className="text-xs">{original.actorName}</span>
      ),
    },
    {
      id: "values",
      header: "Changes",
      cell: ({ row: { original } }) => {
        const changes = auditChanges(original);
        if (!changes.length)
          return (
            <>
              <span aria-hidden="true" className="text-muted-foreground">
                —
              </span>
              <span className="sr-only">No values recorded</span>
            </>
          );
        return (
          <div className="grid min-w-44 max-w-64 gap-0.5 text-xs">
            {changes.slice(0, 2).map((change) => (
              <span
                key={change.key}
                className="line-clamp-2 wrap-anywhere whitespace-normal"
              >
                {formatAuditChange(change)}
              </span>
            ))}
            {changes.length > 2 && (
              <span className="text-muted-foreground">
                +{changes.length - 2} more
              </span>
            )}
          </div>
        );
      },
    },
  ];
}
