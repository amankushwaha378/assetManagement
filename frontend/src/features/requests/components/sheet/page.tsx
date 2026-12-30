import type { ReactNode } from "react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { User } from "@/shared/auth/lib/auth.types";
import { useReviewDialog } from "@/hooks/use-review-dialog";
import { requestCode } from "../../lib/requests.format";
import type { AssetRequest } from "../../lib/requests.types";
import { RequestSheetCancel, ReviewForm, requestReviewPermissions, type ReviewView } from "./actions";
import { RequestSheetDetails, RequestStatusContext } from "./details";

export function RequestDetailsDrawer({
  row,
  user,
  close,
  restoreFocus,
  refresh,
  view,
  children,
}: {
  row?: AssetRequest;
  user: User;
  close: () => void;
  restoreFocus: () => void;
  refresh: () => void;
  view: ReviewView;
  children?: ReactNode;
}) {
  const review = useReviewDialog(close, refresh);
  const own = row?.requestedBy === user.id;
  const permissions = requestReviewPermissions(row, user, view);
  const recordingDecision = review.isPending;
  return (
    <Sheet
      open={Boolean(row)}
      onOpenChange={(open) => {
        if (!open && !recordingDecision) {
          review.reset();
          close();
        }
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close request details"
        onEscapeKeyDown={(event) => {
          if (recordingDecision) event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle>Asset Request Details</SheetTitle>
          <SheetDescription className="dash-mono">
            {row && requestCode(row.id)}
          </SheetDescription>
        </SheetHeader>
        {row && (
          <SheetBody>
            <RequestSheetDetails row={row} own={own} />
            {permissions.approve ? (
              <ReviewForm
                key={row.id}
                row={row}
                canReject={permissions.reject}
                pending={review.isPending}
                error={review.error}
                submit={(decision, remarks) =>
                  review.submit(row.id, decision, remarks)
                }
              />
            ) : (
              <RequestStatusContext status={row.status} />
            )}
            {children}
          </SheetBody>
        )}
        {row && permissions.cancel && !recordingDecision && (
          <SheetFooter>
            <RequestSheetCancel requestId={row.id} close={close} />
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
