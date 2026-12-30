import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmAction } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { SheetFooter } from "@/components/ui/sheet";
import type { User } from "@/shared/auth/lib/auth.types";
import { AssignmentReturnAction } from "@/features/returns/components/form-dialog";
import { isOpen as isReturnOpen } from "@/features/returns/lib/return-status";
import { useAssignmentReturns, useConfirmAssignmentReceipt } from "@/hooks/useAssignments";
import { DetailLink } from "@/shared/detail-navigation";
import { assignmentCode } from "../../lib/assignments.format";
import type { AssignmentDetail } from "../../lib/assignments.types";

export function AssignmentSheetActions({
  record,
  user,
  close,
}: {
  record: AssignmentDetail;
  user: User;
  close: () => void;
}) {
  const awaitingReceipt =
    !record.returnedAt && !record.receiptConfirmed;
  const canConfirm = awaitingReceipt && record.assignedTo.id === user.id;
  const canStartReturn = Boolean(
    !record.returnedAt &&
    !record.lossReportId &&
    record.asset.status !== "LOST",
  );
  const returns = useAssignmentReturns(record.id, canStartReturn);
  const receiptConfirmation = useConfirmAssignmentReceipt();
  const pendingReturn = canStartReturn
    ? returns.data?.find(({ status }) => isReturnOpen(status))
    : undefined;

  return (
    <SheetFooter>
      <Button variant="outline" onClick={close}>
        Close
      </Button>
      {canStartReturn &&
        (pendingReturn ? (
          <Button variant="outline" asChild>
            <DetailLink to={`/returns?return=${pendingReturn.id}`}>
              Open Return
            </DetailLink>
          </Button>
        ) : returns.isSuccess ? (
          <AssignmentReturnAction
            assignmentId={record.id}
            onSaved={close}
          />
        ) : returns.isError ? (
          <Button
            variant="outline"
            onClick={() => void returns.refetch()}
          >
            Retry loading return status
          </Button>
        ) : (
          <Button disabled>Initiate Return</Button>
        ))}
      {canConfirm &&
        (record.signature ? (
          <Button size="sm" asChild>
            <Link to={`/sign?assignment=${record.id}`}>
              Review &amp; Sign Receipt
            </Link>
          </Button>
        ) : (
          <ConfirmAction
            trigger={
              <Button size="sm" disabled={receiptConfirmation.isPending}>
                Confirm Receipt
              </Button>
            }
            title="Confirm Receipt"
            description="Confirm that you physically received this asset."
            confirmLabel="Confirm Receipt"
            onConfirm={async () => {
              await receiptConfirmation.mutateAsync(record.id);
              toast.success(`Receipt confirmed for assignment ${assignmentCode(record.id)}`);
              close();
            }}
          />
        ))}
    </SheetFooter>
  );
}
