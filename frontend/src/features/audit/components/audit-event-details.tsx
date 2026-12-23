import { auditChanges } from "@/lib/audit-values";
import { formatStatus } from "@/lib/record-format";
import { DetailSection } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { RecordDetails } from "@/shared/record-details";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import type { AuditEvent } from "../api/audit";

const eventTones = {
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

export function EventStatus({ event }: { event: AuditEvent }) {
  return (
    <DashStatus
      label={formatStatus(event.eventType)}
      tone={eventTones[event.eventType]}
    />
  );
}

function AssetTag({ event }: { event: AuditEvent }) {
  return (
    <DetailLink
      to={`/inventory/${event.assetId}`}
      className="font-mono text-xs font-medium text-primary hover:underline"
    >
      {event.assetTag}
    </DetailLink>
  );
}

export function AuditEventDetails({
  event,
  close,
  restoreFocus,
}: {
  event?: AuditEvent;
  close: () => void;
  restoreFocus: () => void;
}) {
  const changes = event ? auditChanges(event) : [];
  return (
    <RecordDetails
      title={event ? "Audit Event" : undefined}
      description={event && eventCode(event.id)}
      close={close}
      restoreFocus={restoreFocus}
    >
      {event && (
        <>
          <DetailSection
            title="Event Information"
            fieldsClassName="@min-[16rem]/detail-section:grid-cols-2"
            fields={[
              {
                label: "Asset",
                fullWidth: true,
                value: (
                  <>
                    <span className="block">{assetModel(event)}</span>
                    <AssetTag event={event} />
                  </>
                ),
              },
              { label: "Event Type", value: <EventStatus event={event} /> },
              {
                label: "Performed By",
                value: (
                  <UserProfileLink
                    userId={event.actorId}
                    label={event.actorName}
                  />
                ),
              },
              {
                label: "Timestamp",
                fullWidth: true,
                value: (
                  <time className="dash-mono" dateTime={event.createdAt}>
                    {utcStamp(event.createdAt)} UTC
                  </time>
                ),
              },
              ...(event.description
                ? [
                    {
                      label: "Description",
                      fullWidth: true,
                      value: (
                        <p className="font-normal whitespace-pre-wrap">
                          {event.description}
                        </p>
                      ),
                    },
                  ]
                : []),
            ]}
          />
          <section
            aria-label="Recorded Changes"
            className="@container/audit-changes min-w-0 overflow-hidden rounded-lg border bg-card"
          >
            <h3 className="border-b px-3 py-2.5 text-sm font-semibold">
              Recorded Changes
            </h3>
            {changes.length ? (
              <ul className="divide-y">
                {changes.map(({ key, label, before, after }) => (
                  <li key={key} className="grid min-w-0 gap-2 px-3 py-3">
                    <h4 className="text-[13px] font-semibold wrap-anywhere">
                      {label}
                    </h4>
                    <dl className="grid divide-y overflow-hidden rounded-md border bg-[var(--dash-inset)] @min-[19rem]/audit-changes:grid-cols-2 @min-[19rem]/audit-changes:divide-x @min-[19rem]/audit-changes:divide-y-0">
                      <div className="min-w-0 px-2.5 py-2">
                        <dt className="text-xs text-muted-foreground">
                          Previous value
                        </dt>
                        <dd className="mt-1 text-[13px] leading-5 wrap-anywhere whitespace-pre-wrap text-muted-foreground">
                          {before ?? "Not recorded"}
                        </dd>
                      </div>
                      <div className="min-w-0 px-2.5 py-2">
                        <dt className="text-xs text-muted-foreground">
                          New value
                        </dt>
                        <dd className="mt-1 text-[13px] leading-5 font-medium wrap-anywhere whitespace-pre-wrap">
                          {after ?? "Not recorded"}
                        </dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-3 py-3 text-sm text-muted-foreground">
                No values recorded for this event.
              </p>
            )}
          </section>
        </>
      )}
    </RecordDetails>
  );
}
