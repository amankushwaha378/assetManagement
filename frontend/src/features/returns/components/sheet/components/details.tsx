import { ChevronDown, Package } from "lucide-react";
import { formatStatus, stamp } from "@/lib/record-format";
import { cn } from "@/lib/utils";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { modelOf } from "@/shared/workflow-ui";
import type { ReturnDetail } from "../../../lib/returns.types";

const dateTime = (value: string) => new Date(value).toLocaleString();

export function ReturnContext({ record }: { record: ReturnDetail }) {
  const { asset, assignedTo, returnedAt } = record.assignment;
  const fields = [
    { label: "Assignment", value: `ASG-${record.assignmentId}` },
    { label: "Serial Number", value: asset.serialNumber },
    { label: "Current Condition", value: formatStatus(asset.condition) },
    {
      label: "Initiated By",
      value: <UserProfileLink person={record.initiatedBy} />,
    },
    { label: "Initiated At", value: dateTime(record.createdAt) },
    ...(record.receivedAt
      ? [
          { label: "Received At", value: dateTime(record.receivedAt) },
          {
            label: "Received By",
            value: <UserProfileLink person={record.receivedBy} />,
          },
        ]
      : []),
    ...(record.status === "COMPLETED" && record.inspectedAt
      ? [
          { label: "Inspected At", value: dateTime(record.inspectedAt) },
          {
            label: "Inspected By",
            value: <UserProfileLink person={record.inspectedBy} />,
          },
        ]
      : []),
    ...(returnedAt
      ? [{ label: "Custody Closed", value: dateTime(returnedAt) }]
      : []),
    { label: "Return Reason", value: record.reason, fullWidth: true },
  ];

  return (
    <div className="dash-panel min-w-0 overflow-hidden">
      <div className="flex items-start gap-3 p-3 sm:p-4">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg border bg-[var(--dash-raised)] text-muted-foreground">
          <Package className="size-4" aria-hidden="true" />
        </div>
        <div className="grid min-w-0 gap-1">
          <h3 className="dash-title wrap-anywhere">{modelOf(asset)}</h3>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <DetailLink
              className="font-mono wrap-anywhere text-primary underline-offset-4 hover:underline focus-visible:underline"
              to={`/inventory/${asset.id}`}
            >
              {asset.assetTag}
            </DetailLink>
            <span className="wrap-anywhere">
              Assigned to <UserProfileLink person={assignedTo} />
            </span>
            {record.expectedReturnDate && (
              <span>
                Expected{" "}
                <time dateTime={stamp(record.expectedReturnDate)}>
                  {stamp(record.expectedReturnDate)}
                </time>
              </span>
            )}
          </div>
        </div>
      </div>
      <details className="group/return-context border-t">
        <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 px-3 text-xs font-medium text-muted-foreground hover:bg-[var(--dash-raised)] hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-4 pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
          Record details
          <ChevronDown
            className="size-4 shrink-0 transition-transform group-open/return-context:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </summary>
        <dl className="grid gap-x-4 gap-y-3 px-3 pb-3 pt-2 sm:px-4 @min-[24rem]/return-details:grid-cols-2">
          {fields.map(({ label, value, fullWidth }) => (
            <div
              key={label}
              className={cn("min-w-0", fullWidth && "col-span-full")}
            >
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-sm wrap-anywhere">{value ?? "-"}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}
