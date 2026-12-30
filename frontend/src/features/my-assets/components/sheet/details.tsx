import { Wrench } from "lucide-react";
import { formatStatus } from "@/lib/record-format";
import { Timeline, type TimelineItem } from "@/shared/asset-ui";
import { UserProfileLink } from "@/shared/user-profile-link";
import type { AssignedAssetDetail } from "../../lib/my-assets.types";
import { AssetDetailField, DateValue, ReceiptStatus } from "../asset-display";
import { IncidentTicket } from "./incident-ticket";

function assignmentHistory(assignment: AssignedAssetDetail): TimelineItem[] {
  const events: TimelineItem[] = [
    {
      id: "assigned",
      title: "Assigned to you",
      date: assignment.assignedAt,
      detail: (
        <>
          Assigned by <UserProfileLink person={assignment.assignedBy} />
        </>
      ),
    },
  ];
  if (assignment.receiptConfirmedAt)
    events.push({
      id: "receipt",
      title: "Physical receipt confirmed",
      date: assignment.receiptConfirmedAt,
    });
  for (const record of assignment.returns) {
    const detail = `RET-${record.id}`;
    events.push({
      id: `${detail}-initiated`,
      title:
        record.status === "CANCELLED"
          ? "Return requested (later cancelled)"
          : "Return requested",
      date: record.createdAt,
      detail,
    });
    if (record.receivedAt)
      events.push({
        id: `${detail}-received`,
        title: "Asset received for return",
        date: record.receivedAt,
        detail,
      });
    if (record.inspectedAt)
      events.push({
        id: `${detail}-inspected`,
        title: "Return inspected",
        date: record.inspectedAt,
        detail,
      });
  }
  if (assignment.returnedAt)
    events.push({
      id: "returned",
      title: "Assignment closed",
      date: assignment.returnedAt,
    });
  return events.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

export function MyAssetDetails({ assignment, assetTag }: {
  assignment: AssignedAssetDetail;
  assetTag: string;
}) {
  const asset = assignment.asset;
  const active = !assignment.returnedAt;
  const maintenance = asset.maintenanceTasks[0];

  return (
    <>
      {assignment.custodyIncident && (
        <IncidentTicket
          ticket={assignment.custodyIncident}
          assetTag={assetTag}
        />
      )}
      {active && asset.status === "UNDER_REPAIR" && (
        <section className="flex items-start gap-2 rounded-md border bg-[var(--warning-surface)] p-3.5 text-[var(--warning-text)]">
          <Wrench
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <div className="grid gap-1">
            <h3 className="text-sm font-semibold">Under Maintenance</h3>
            <p className="text-xs">
              {maintenance
                ? `MNT-${maintenance.id} · ${formatStatus(maintenance.status)}`
                : "Awaiting maintenance updates"}
            </p>
          </div>
        </section>
      )}
      <section className="grid gap-3 rounded-xl border bg-card p-4">
        <h3 className="font-heading text-base font-semibold">
          Asset Specifications &amp; Identity
        </h3>
        {asset.model.description && (
          <p className="wrap-anywhere whitespace-pre-wrap text-sm text-muted-foreground">
            {asset.model.description}
          </p>
        )}
        <dl className="grid grid-cols-2 gap-3">
          <AssetDetailField label="Serial Number">
            {asset.serialNumber}
          </AssetDetailField>
          <AssetDetailField label="Current Condition">
            {formatStatus(asset.condition)}
          </AssetDetailField>
          <AssetDetailField label="Warranty Expiry">
            <DateValue date={asset.warrantyExpiry} />
          </AssetDetailField>
        </dl>
      </section>
      <section className="grid gap-3 rounded-xl border bg-card p-4">
        <h3 className="font-heading text-base font-semibold">
          Assignment &amp; Receipt
        </h3>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <AssetDetailField label="Assigned Date">
            <DateValue date={assignment.assignedAt} />
          </AssetDetailField>
          {assignment.returnedAt ? (
            <AssetDetailField
              label={
                assignment.lossReportId
                  ? "Closed Due to Loss"
                  : "Returned"
              }
            >
              <DateValue date={assignment.returnedAt} />
            </AssetDetailField>
          ) : (
            <AssetDetailField label="Return Due">
              <DateValue
                date={assignment.expectedReturnDate}
                empty="Ongoing"
              />
            </AssetDetailField>
          )}
          <AssetDetailField label="Receipt Status">
            <ReceiptStatus assignment={assignment} />
          </AssetDetailField>
        </dl>
      </section>
      <section className="grid gap-3 rounded-xl border bg-card p-4">
        <h3 className="font-heading text-base font-semibold">
          Assignment History
        </h3>
        <Timeline items={assignmentHistory(assignment)} />
      </section>
    </>
  );
}
