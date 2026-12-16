import { useState } from "react";
import { TableCell } from "@/components/ui/table";
import type { AssignmentSummary } from "@/services/assets";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useRecords, WorkflowTable } from "@/shared/workflow-ui";
import { stamp } from "@/lib/record-format";

export function AssignmentHistory({ assetId }: { assetId: string }) {
  const history = useRecords<AssignmentSummary>("/assignments", true, {
    assetId,
  });
  const [page, setPage] = useState(1);
  return (
    <WorkflowTable
      compact
      responsive
      source="asset_assignments"
      title="Assignment History"
      unit="records"
      rows={history.data ?? []}
      page={page}
      setPage={setPage}
      loading={history.isPending}
      error={history.error}
      retry={() => void history.refetch()}
      empty="No assignments have been recorded."
      headers={[
        "Assigned To",
        "Assigned By",
        "Reason",
        "Assigned Date",
        "Returned Date",
        "Receipt",
      ]}
      render={(row) => (
        <>
          <TableCell className="text-xs"><UserProfileLink person={row.assignedTo} /></TableCell>
          <TableCell className="text-xs"><UserProfileLink person={row.assignedBy} /></TableCell>
          <TableCell className="text-xs whitespace-normal">
            {row.assignmentReason ?? "—"}
          </TableCell>
          <TableCell className="dash-mono">{stamp(row.assignedAt)}</TableCell>
          <TableCell className="dash-mono">{stamp(row.returnedAt)}</TableCell>
          <TableCell>
            <DashStatus
              label={
                row.receiptConfirmed
                  ? `Confirmed · ${stamp(row.receiptConfirmedAt)}`
                  : "Awaiting receipt"
              }
              tone={row.receiptConfirmed ? "positive" : "warning"}
            />
          </TableCell>
        </>
      )}
    />
  );
}
