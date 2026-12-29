import { Boxes } from "lucide-react";
import type { AssetDetail } from "@/lib/asset-records";
import { stamp } from "@/lib/record-format";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import { AssetDetailField, AssetDetailPanel, assetFieldGrid } from "./detail-panel";

export function AssetCustody({ asset }: { asset: AssetDetail }) {
  const active = asset.activeCustody;
  return (
    <AssetDetailPanel
      title="Current Assignment"
      adornment={
        <DashStatus
          label={active ? "Active Custody" : "Unassigned"}
          tone={active ? "info" : "neutral"}
        />
      }
    >
      {active ? (
        <>
          <div className="flex flex-col gap-3 border-b bg-[var(--dash-raised)]/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className="grid size-9 shrink-0 place-items-center rounded-full border bg-[var(--dash-raised)] text-[11px] font-semibold text-primary"
                aria-hidden="true"
              >
                {active.assignedTo.firstName[0]}
                {active.assignedTo.lastName[0]}
              </div>
              <div className="min-w-0">
                <div className="dash-label">Assigned Employee</div>
                <p className="text-[13px] font-semibold">
                  <UserProfileLink person={active.assignedTo} />
                </p>
                {asset.department && (
                  <p className="text-xs text-muted-foreground">
                    {asset.department.name}
                  </p>
                )}
              </div>
            </div>
            <div className="shrink-0 sm:text-right">
              <p className="dash-label">Receipt Confirmation</p>
              <p
                className="font-mono text-[13px] leading-5"
                style={{
                  color: active.receiptConfirmed
                    ? "var(--dash-available)"
                    : "var(--dash-warning)",
                }}
              >
                {active.receiptConfirmed
                  ? `CONFIRMED${active.receiptConfirmedAt ? ` · ${stamp(active.receiptConfirmedAt)}` : ""}`
                  : "AWAITING RECEIPT"}
              </p>
              <p className="text-xs text-muted-foreground">
                {active.receiptConfirmed
                  ? "Signed by custodian"
                  : "Pending custodian confirmation"}
              </p>
            </div>
          </div>
          <dl className={assetFieldGrid}>
            <AssetDetailField label="Assigned By">
              <UserProfileLink person={active.assignedBy} />
            </AssetDetailField>
            <AssetDetailField label="Assignment Date" mono>
              {stamp(active.assignedAt)}
            </AssetDetailField>
            <AssetDetailField label="Expected Return Date" mono>
              {stamp(active.expectedReturnDate)}
            </AssetDetailField>
            <AssetDetailField label="Assignment Reason">
              {active.assignmentReason ?? "—"}
            </AssetDetailField>
          </dl>
        </>
      ) : (
        <>
          <div className="flex items-start gap-3 border-b bg-[var(--dash-raised)] p-5">
            <Boxes
              className="mt-0.5 size-5 shrink-0 text-[var(--dash-available)]"
              aria-hidden="true"
            />
            <div>
              <h3 className="dash-title">Not currently assigned</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                This asset has no active custody. Previous assignments appear in
                Assignment History.
              </p>
            </div>
          </div>
          <dl className={assetFieldGrid}>
            <AssetDetailField label="Pool Department">{asset.department?.name}</AssetDetailField>
          </dl>
        </>
      )}
    </AssetDetailPanel>
  );
}
