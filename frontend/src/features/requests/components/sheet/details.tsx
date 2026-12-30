import { Info } from "lucide-react";
import { stamp } from "@/lib/record-format";
import { DetailSection } from "@/shared/asset-ui";
import { UserProfileLink } from "@/shared/user-profile-link";
import { statusInfo } from "../../lib/request-status";
import type { AssetRequest } from "../../lib/requests.types";
import { departmentLabel, modelLabel, QueueStatus } from "../approval-display";

export function RequestSheetDetails({ row, own }: { row: AssetRequest; own: boolean }) {
  return (
    <>
      <DetailSection
        title="Request Information"
        fieldsClassName="@min-[20rem]/detail-section:grid-cols-2"
        fields={[
          {
            label: "Requester",
            value: (
              <>
                <UserProfileLink person={row.requester} />
                {own && " (You)"}
              </>
            ),
          },
          { label: "Department", value: departmentLabel(row) },
          { label: "Asset Category", value: row.category.name },
          { label: "Requested Model", value: modelLabel(row) },
          {
            label: "Submission Date",
            value: (
              <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
            ),
          },
          {
            label: "Current Status",
            value: <QueueStatus status={row.status} />,
          },
          {
            label: "Reason",
            fullWidth: true,
            value: (
              <span className="whitespace-pre-wrap">{row.reason}</span>
            ),
          },
          ...(row.status === "CANCELLED"
            ? [
                {
                  label: "Cancellation Reason",
                  value: (
                    <span className="whitespace-pre-wrap">
                      {row.cancellationReason ?? "No reason recorded"}
                    </span>
                  ),
                  fullWidth: true,
                },
              ]
            : []),
          {
            label: "Specifications",
            fullWidth: true,
            value: row.specifications && (
              <span className="whitespace-pre-wrap">
                {row.specifications}
              </span>
            ),
          },
        ]}
      />
      <section className="dash-panel grid gap-2 p-4">
        <h3 className="dash-title">Approval Decision History</h3>
        {row.approvals.length ? (
          [...row.approvals]
            .sort((a, b) => b.decidedAt.localeCompare(a.decidedAt))
            .map((entry) => (
              <div
                key={entry.id}
                className="grid gap-2 border-t pt-2 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <QueueStatus status={entry.decision} />
                  <UserProfileLink person={entry.approver} />
                  <time
                    className="dash-mono sm:ml-auto"
                    dateTime={entry.decidedAt}
                  >
                    {stamp(entry.decidedAt)}
                  </time>
                </div>
                {entry.remarks && (
                  <p className="wrap-break-word whitespace-pre-wrap text-muted-foreground">
                    {entry.remarks}
                  </p>
                )}
              </div>
            ))
        ) : (
          <p className="text-xs text-muted-foreground">
            No decision recorded yet.
          </p>
        )}
      </section>
    </>
  );
}

export function RequestStatusContext({ status }: { status: AssetRequest["status"] }) {
  return (
    <p className="flex items-start gap-2 rounded-sm border bg-[var(--info-surface)] p-3 text-sm text-[var(--info-text)]">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {statusInfo[status].context}
    </p>
  );
}
