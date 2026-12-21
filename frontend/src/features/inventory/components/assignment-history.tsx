import type { AssignmentSummary } from "@/services/assets";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import type { useRecords } from "@/shared/workflow-ui";
import { stamp } from "@/lib/record-format";
import { LifecycleRecordList } from "./lifecycle-record-list";

export function AssignmentHistory({ history }: {
  history: ReturnType<typeof useRecords<AssignmentSummary>>;
}) {
  return (
    <LifecycleRecordList title="Assignment History" query={history} empty="No assignments have been recorded."
      describe={(row) => ({
        title: `Assignment #${row.id}`,
        fields: [
          { label: "Assigned To", value: <UserProfileLink person={row.assignedTo} /> },
          { label: "Assigned By", value: <UserProfileLink person={row.assignedBy} /> },
          { label: "Assigned Date", value: stamp(row.assignedAt) },
          { label: "Returned Date", value: stamp(row.returnedAt) },
          { label: "Reason", value: row.assignmentReason, fullWidth: true },
          { label: "Receipt", fullWidth: true, value: (
            <DashStatus label={row.receiptConfirmed ? `Confirmed · ${stamp(row.receiptConfirmedAt)}` : "Awaiting receipt"}
              tone={row.receiptConfirmed ? "positive" : "warning"} />
          ) },
        ],
      })}
    />
  );
}
