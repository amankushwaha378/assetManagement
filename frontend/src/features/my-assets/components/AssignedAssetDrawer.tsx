import { Wrench } from "lucide-react";
import { ErrorState } from "@/components/common/feedback";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { isOperator, type User } from "@/features/auth";
import { errorMessage } from "@/lib/api";
import { formatStatus } from "@/lib/record-format";
import { Timeline, type TimelineItem } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useMyAssetDetails } from "../hooks/useMyAssets";
import type { AssignedAssetDetail, AssignedAssetRow } from "../lib/my-assets.types";
import { AssetDetailField, AssetStatus, DateValue, ReceiptStatus } from "./asset-display";
import { IncidentTicket } from "./IncidentTicket";
import { PersonalAssetActions } from "./personal-asset-actions";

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

export function AssignedAssetDrawer({
  row,
  user,
  close,
  restoreFocus,
}: {
  row?: AssignedAssetRow;
  user: User;
  close: () => void;
  restoreFocus: () => void;
}) {
  const query = useMyAssetDetails(row?.id);
  const assignment =
    query.data?.assignedTo.id === user.id ? query.data : undefined;
  const asset = assignment?.asset;
  const active = Boolean(assignment && !assignment.returnedAt);
  const maintenance = asset?.maintenanceTasks[0];

  return (
    <Sheet
      open={Boolean(row)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close asset details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        {row && (
          <SheetHeader>
            <div className="flex flex-wrap items-center gap-2">
              {assignment && isOperator(user) ? (
                <DetailLink
                  className="min-w-0 font-mono text-xs wrap-anywhere text-primary hover:underline"
                  to={`/inventory/${assignment.assetId}`}
                >
                  {row.assetTag}
                </DetailLink>
              ) : (
                <span className="min-w-0 font-mono text-xs wrap-anywhere text-muted-foreground">
                  {row.assetTag}
                </span>
              )}
              <AssetStatus
                status={asset?.status ?? row.assetStatus}
                returnedAt={assignment ? assignment.returnedAt : row.returnedAt}
                lossReportId={(assignment ?? row).lossReportId}
              />
            </div>
            <SheetTitle>{row.model}</SheetTitle>
            <SheetDescription>
              {row.manufacturer} · {row.categoryName}
            </SheetDescription>
          </SheetHeader>
        )}
        <SheetBody>
          {query.isPending && (
            <Skeleton className="h-48" aria-label="Loading asset details" />
          )}
          {query.isError && (
            <ErrorState
              message={errorMessage(query.error)}
              retry={() => void query.refetch()}
            />
          )}
          {query.isSuccess && !assignment && (
            <ErrorState message="This assignment is unavailable." />
          )}
          {!query.isError && row && assignment && asset && (
            <>
              <PersonalAssetActions
                assignment={assignment}
                assetTag={row.assetTag}
                close={close}
              />
              {assignment.custodyIncident && (
                <IncidentTicket
                  ticket={assignment.custodyIncident}
                  assetTag={row.assetTag}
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
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
