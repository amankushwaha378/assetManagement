import type { AssignmentSummary } from "@/services/assets";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import type { useRecords } from "@/shared/workflow-ui";
import { lifecycleDate, LifecycleRecordList } from "./lifecycle-record-list";

export function AssignmentHistory({
  history,
}: {
  history: ReturnType<typeof useRecords<AssignmentSummary>>;
}) {
  return (
    <LifecycleRecordList
      title="Assignment History"
      query={history}
      empty="No assignments have been recorded."
      describe={(row) => ({
        reference: `Assignment #${row.id}`,
        title: <UserProfileLink person={row.assignedTo} />,
        status: (
          <DashStatus
            label={
              row.lossReportId
                ? "Closed"
                : row.returnedAt
                  ? "Returned"
                  : "Active custody"
            }
            tone={row.returnedAt || row.lossReportId ? "neutral" : "info"}
          />
        ),
        facts: [
          { label: "Assigned on", value: lifecycleDate(row.assignedAt) },
          {
            label: "Assigned by",
            value: <UserProfileLink person={row.assignedBy} />,
          },
          {
            label: "Expected return",
            value: lifecycleDate(row.expectedReturnDate),
          },
          {
            label: row.lossReportId ? "Closed on" : "Returned on",
            value: lifecycleDate(row.returnedAt),
          },
          {
            label:
              row.receiptConfirmed && row.receiptConfirmedAt
                ? "Receipt confirmed on"
                : "Receipt",
            value: row.receiptConfirmed
              ? (lifecycleDate(row.receiptConfirmedAt) ?? "Confirmed")
              : row.returnedAt || row.lossReportId
                ? "Unconfirmed"
                : "Awaiting confirmation",
          },
        ],
        notes: [{ label: "Assignment reason", value: row.assignmentReason }],
      })}
    />
  );
}
