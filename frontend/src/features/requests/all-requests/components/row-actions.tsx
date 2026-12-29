import { PackageCheck } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isOperator, type User } from "@/features/auth";
import { nameOf } from "@/lib/record-format";
import { RecordRowMenu, type RecordRowAction } from "@/shared/record-row-menu";
import { requestReviewActions } from "../../components/review-dialog";
import { requestCode } from "../../lib/requests.format";
import type { AssetRequest } from "../../lib/requests.types";
import { FulfillRequestForm } from "./fulfillment";

export function RequestRowActions({ row, user, refresh }: {
  row: AssetRequest;
  user: User;
  refresh: () => void;
}) {
  const operator = isOperator(user);
  const actions: RecordRowAction[] = requestReviewActions(row, user, "all", refresh);
  if (operator && row.status === "PENDING") {
    actions.push({ label: "Fulfill Request", icon: PackageCheck, unavailableReason: "The request must be approved first." });
  }
  if (operator && row.status === "APPROVED") {
    actions.push({
      label: "Fulfill Request",
      icon: PackageCheck,
      render: (dialog) => {
        const close = () => dialog.control.onOpenChange(false);
        return (
          <Dialog {...dialog.control}>
            <DialogContent className="responsive-workflow-dialog max-w-[36rem]" onCloseAutoFocus={dialog.onCloseAutoFocus}>
              <DialogHeader>
                <DialogTitle>Fulfill Request</DialogTitle>
                <DialogDescription>{requestCode(row.id)} · {nameOf(row.requester)}</DialogDescription>
              </DialogHeader>
              <FulfillRequestForm inDialog row={row} cancel={close} onFulfilled={close} />
            </DialogContent>
          </Dialog>
        );
      },
    });
  }
  return <RecordRowMenu recordCode={requestCode(row.id)} detailButtonId={`all-request-detail-${row.id}`} actions={actions} />;
}
