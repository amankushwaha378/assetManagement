import type { ReactNode } from "react";
import { formatStatus, stamp } from "@/lib/record-format";
import { cn } from "@/lib/utils";
import { DashStatus } from "@/shared/stitch-status";
import type { AssignmentDates } from "../lib/my-assets.types";

const statusTones = {
  ASSIGNED: "info",
  UNDER_REPAIR: "warning",
  LOST: "danger",
  AVAILABLE: "positive",
  RETIRED: "neutral",
} as const;

export function AssetStatus({
  status,
  returnedAt,
  lossReportId,
}: {
  status: string;
  returnedAt: string | null;
  lossReportId: number | null;
}) {
  if (lossReportId) return <DashStatus label="Lost" tone="danger" />;
  return (
    <DashStatus
      label={returnedAt ? "Returned" : formatStatus(status)}
      tone={
        returnedAt
          ? "neutral"
          : (statusTones[status as keyof typeof statusTones] ?? "neutral")
      }
    />
  );
}

export function ReceiptStatus({ assignment }: { assignment: AssignmentDates }) {
  return (
    <DashStatus
      label={
        assignment.receiptConfirmed
          ? "Confirmed"
          : assignment.returnedAt
            ? "Unconfirmed"
            : "Awaiting confirmation"
      }
      tone={
        assignment.receiptConfirmed
          ? "positive"
          : assignment.returnedAt
            ? "neutral"
            : "warning"
      }
    />
  );
}

export function DateValue({
  date,
  empty = "—",
}: {
  date: string | null;
  empty?: string;
}) {
  return date ? <time dateTime={date}>{stamp(date)}</time> : empty;
}

export function AssetDetailField({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="dash-label">{label}</dt>
      <dd className="mt-1 wrap-anywhere text-sm">{children}</dd>
    </div>
  );
}
