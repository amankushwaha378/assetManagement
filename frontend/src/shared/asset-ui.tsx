import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatStatus } from "@/lib/record-format";
import { cn } from "@/lib/utils";

const statusTone: Record<string, "positive" | "warning" | "danger" | "info"> = {
  AVAILABLE: "positive", NEW: "positive", GOOD: "positive", COMPLETED: "positive",
  FULFILLED: "positive", APPROVED: "positive",
  FAIR: "warning", PENDING: "warning", INITIATED: "warning",
  UNDER_REPAIR: "warning", IN_PROGRESS: "warning", UNDER_REVIEW: "warning",
  LOST: "danger", DAMAGED: "danger", NON_FUNCTIONAL: "danger", REJECTED: "danger",
  ASSIGNED: "info", RECEIVED: "info", INSPECTED: "info",
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge variant="outline" data-tone={statusTone[status]} className="status-badge">
    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{formatStatus(status)}
  </Badge>;
}

export function AssetIdentity({ label, tag }: { label: string; tag: string }) {
  return <div className="grid min-w-0 gap-0.5 wrap-anywhere">
    <span className="font-medium">{label}</span>
    <span className="dash-mono">{tag}</span>
  </div>;
}

export function DetailSection({ title, fields, fieldsClassName = "sm:grid-cols-2 in-data-[slot=dialog-content]:@max-[24rem]/detail-section:grid-cols-1 in-data-[slot=sheet-content]:@max-[24rem]/detail-section:grid-cols-1" }: {
  title: string;
  fields: { label: string; value: ReactNode; fullWidth?: boolean }[];
  fieldsClassName?: string;
}) {
  return <Card className="detail-section in-data-[slot=dialog-content]:ring-0 in-data-[slot=sheet-content]:ring-0 in-data-[slot=dialog-content]:[--card-spacing:--spacing(3)] in-data-[slot=sheet-content]:[--card-spacing:--spacing(3)]">
    <CardHeader><CardTitle><h3>{title}</h3></CardTitle></CardHeader>
    <CardContent className="@container/detail-section"><dl className={cn("grid gap-4 in-data-[slot=dialog-content]:gap-3 in-data-[slot=sheet-content]:gap-3", fieldsClassName)}>
      {fields.map(({ label, value, fullWidth }) => <div key={label} className={cn("min-w-0", fullWidth && "col-span-full")}><dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="mt-1 wrap-anywhere text-sm font-medium">{value ?? "—"}</dd></div>)}
    </dl></CardContent>
  </Card>;
}

export type TimelineItem = { id: string | number; title: string; date: string; detail?: ReactNode };

export function Timeline({ items }: { items: TimelineItem[] }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">No activity recorded.</p>;
  return <ol className="ml-1 border-l">{items.map(({ id, title, date, detail }) => (
    <li key={id} className="relative grid gap-1 py-2 pl-4">
      <span aria-hidden="true" className="absolute top-4 -left-1 size-2 rounded-full bg-primary" />
      <p className="text-sm font-medium">{title}</p>
      <time className="text-xs text-muted-foreground" dateTime={date}>{new Date(date).toLocaleString()}</time>
      {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
    </li>
  ))}</ol>;
}
