import { DashStatus } from "@/shared/stitch-status";

export const stages = {
  INITIATED: {
    label: "Awaiting Receipt",
    title: "Awaiting Physical Receipt",
    action: "Receive",
    tone: "warning",
  },
  RECEIVED: {
    label: "Awaiting Inspection",
    title: "Awaiting Inspection",
    action: "Inspect",
    tone: "info",
  },
  INSPECTED: {
    label: "Inspected",
    title: "Inspected — Ready to Complete",
    action: "Complete",
    tone: "info",
  },
  COMPLETED: {
    label: "Completed",
    title: "Completed Returns",
    action: "View",
    tone: "positive",
  },
  CANCELLED: {
    label: "Cancelled",
    title: "Cancelled Returns",
    action: "View",
    tone: "neutral",
  },
} as const;
export type Stage = keyof typeof stages;
export const queueStages = [
  "INITIATED",
  "RECEIVED",
  "INSPECTED",
  "COMPLETED",
] as const;
export const isOpen = (status: Stage) =>
  status !== "COMPLETED" && status !== "CANCELLED";
export const returnCode = (id: number) => `RET-${id}`;
export function ReturnStatus({ status }: { status: Stage }) {
  return <DashStatus label={stages[status].label} tone={stages[status].tone} />;
}
