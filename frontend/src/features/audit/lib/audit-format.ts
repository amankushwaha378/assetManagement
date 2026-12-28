import { auditChanges } from "@/lib/audit-values";
import { formatStatus } from "@/lib/record-format";
import type { AuditEvent } from "./audit.types";

export const eventTones = {
  CREATED: "positive",
  ASSIGNED: "info",
  RETURNED: "positive",
  TRANSFERRED: "info",
  REPAIRED: "positive",
  DAMAGED: "danger",
  REPORTED_LOST: "danger",
  STATUS_CHANGED: "warning",
  RETIRED: "neutral",
} as const satisfies Record<AuditEvent["eventType"], string>;

export const eventCode = (id: number) => `EVT-${id}`;
export const assetModel = (event: AuditEvent) =>
  `${event.manufacturer} ${event.modelName}`;
export const utcStamp = (date: string) => date.slice(0, 19).replace("T", " ");
export const eventOptions = Object.keys(eventTones).map((value) => ({
  value,
  label: formatStatus(value),
}));

export function formatAuditExport(events: AuditEvent[]) {
  return [
    [
      "Event ID",
      "Timestamp (UTC)",
      "Asset Tag",
      "Model",
      "Event Type",
      "Performed By",
      "Description",
      "Previous Value",
      "New Value",
    ],
    ...events.map((event) => {
      const changes = auditChanges(event);
      const values = (side: "before" | "after") =>
        changes
          .flatMap((change) => {
            const value = change[side];
            return value === undefined
              ? []
              : [change.key === "value" ? value : `${change.label}: ${value}`];
          })
          .join("\n");
      return [
        eventCode(event.id),
        utcStamp(event.createdAt),
        event.assetTag,
        assetModel(event),
        event.eventType,
        event.actorName,
        event.description,
        values("before"),
        values("after"),
      ];
    }),
  ];
}
