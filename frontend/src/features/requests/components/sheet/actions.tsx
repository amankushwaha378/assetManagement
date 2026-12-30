import { Check, CircleX, LoaderCircle, X } from "lucide-react";
import { useCallback, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { User } from "@/shared/auth/lib/auth.types";
import { errorMessage } from "@/lib/api";
import { useReviewDialog } from "@/hooks/use-review-dialog";
import type {
  RecordRowAction,
  RowActionDialog,
} from "@/shared/record-row-menu";
import { requestCode } from "../../lib/requests.format";
import type { AssetRequest, ReviewDecision } from "../../lib/requests.types";
import { modelLabel } from "../approval-display";
import { CancelAssetRequest } from "../cancel-asset-request";

export type ReviewView = "approvals" | "all";

export function requestReviewPermissions(
  row: AssetRequest | undefined,
  user: User,
  view: ReviewView,
) {
  const own = row?.requestedBy === user.id;
  const admin = user.roles.includes("ADMIN");
  const pending = row?.status === "PENDING";
  const approve =
    pending &&
    (admin || (view === "approvals" && user.roles.includes("MANAGER") && !own));
  return {
    approve,
    reject: approve && view === "approvals" && !own,
    cancel: pending && view === "all" && (admin || own),
  };
}

export function requestReviewActions(
  row: AssetRequest,
  user: User,
  view: ReviewView,
  refresh: () => void,
): RecordRowAction[] {
  const permissions = requestReviewPermissions(row, user, view);
  const actions: RecordRowAction[] = [];
  if (permissions.approve)
    actions.push({
      label: "Approve Request",
      icon: Check,
      render: (dialog) => (
        <RequestDecisionDialog
          row={row}
          decision="APPROVED"
          dialog={dialog}
          refresh={refresh}
        />
      ),
    });
  if (permissions.reject)
    actions.push({
      label: "Reject Request",
      icon: X,
      variant: "destructive",
      render: (dialog) => (
        <RequestDecisionDialog
          row={row}
          decision="REJECTED"
          dialog={dialog}
          refresh={refresh}
        />
      ),
    });
  if (permissions.cancel)
    actions.push({
      label: "Cancel Request",
      icon: CircleX,
      variant: "destructive",
      render: (dialog) => <CancelAssetRequest id={row.id} dialog={dialog} />,
    });
  return actions;
}

function RequestDecisionDialog({
  row,
  decision,
  dialog,
  refresh,
}: {
  row: AssetRequest;
  decision: ReviewDecision;
  dialog: RowActionDialog;
  refresh: () => void;
}) {
  const review = useReviewDialog(
    () => dialog.control.onOpenChange(false),
    refresh,
  );
  const approving = decision === "APPROVED";
  return (
    <Dialog
      open={dialog.control.open}
      onOpenChange={(open) => {
        if (!review.isPending) dialog.control.onOpenChange(open);
      }}
    >
      <DialogContent
        className="responsive-workflow-dialog max-w-[32rem]"
        showCloseButton={!review.isPending}
        onCloseAutoFocus={dialog.onCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle>
            {approving ? "Approve Request" : "Reject Request"}
          </DialogTitle>
          <DialogDescription>
            {requestCode(row.id)} · {modelLabel(row)}
          </DialogDescription>
        </DialogHeader>
        <ReviewForm
          row={row}
          canReject={!approving}
          canApprove={approving}
          pending={review.isPending}
          error={review.error}
          submit={(choice, remarks) => review.submit(row.id, choice, remarks)}
        />
      </DialogContent>
    </Dialog>
  );
}

export function ReviewForm({
  row,
  canReject,
  canApprove = true,
  pending,
  error,
  submit,
}: {
  row: AssetRequest;
  canReject: boolean;
  canApprove?: boolean;
  pending: boolean;
  error?: unknown;
  submit: (decision: ReviewDecision, remarks: string) => void;
}) {
  const [remarks, setRemarks] = useState("");
  const [decision, setDecision] = useState<ReviewDecision | null>(null);
  const [requireRemarks, setRequireRemarks] = useState(false);
  const remarksInput = useRef<HTMLTextAreaElement>(null);
  const remarksId = useId();
  const focusConfirmation = useCallback(
    (heading: HTMLHeadingElement | null) => heading?.focus(),
    [],
  );
  const approve = decision === "APPROVED";
  const action = approve ? "approval" : "rejection";

  function choose(next: ReviewDecision) {
    if (next === "REJECTED" && !remarks.trim()) {
      setRequireRemarks(true);
      remarksInput.current?.focus();
      return;
    }
    setRequireRemarks(false);
    setDecision(next);
  }

  return (
    <section
      aria-label="Record decision"
      className="dash-panel grid w-full gap-3 p-4"
    >
      <div className="grid gap-1.5">
        <Label htmlFor={remarksId}>Decision Remarks</Label>
        <Textarea
          id={remarksId}
          ref={remarksInput}
          value={remarks}
          maxLength={1000}
          readOnly={Boolean(decision)}
          aria-invalid={requireRemarks}
          aria-describedby={`${remarksId}-guidance`}
          placeholder="Add review notes or rejection rationale…"
          onChange={(event) => {
            setRemarks(event.target.value);
            if (event.target.value.trim()) setRequireRemarks(false);
          }}
        />
        <p
          id={`${remarksId}-guidance`}
          role={requireRemarks ? "alert" : undefined}
          className={
            requireRemarks
              ? "text-xs text-destructive"
              : "text-xs text-muted-foreground"
          }
        >
          {requireRemarks
            ? "Enter remarks to reject this request."
            : canReject
              ? canApprove
                ? "Remarks are required for rejection and optional for approval."
                : "Remarks are required."
              : "Remarks are optional."}
        </p>
      </div>
      {decision ? (
        <div className="grid gap-3 rounded-sm border bg-[var(--dash-inset)] p-3">
          <div>
            <h3 className="dash-title" tabIndex={-1} ref={focusConfirmation}>
              Confirm {action} for {requestCode(row.id)}
            </h3>
            <p className="text-xs text-muted-foreground">
              {approve
                ? "An Admin or Asset Manager can fulfill this request after approval."
                : "The rejection and your remarks will be recorded with the request."}
            </p>
          </div>
          {Boolean(error) && (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage(error)}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => {
                setDecision(null);
                remarksInput.current?.focus();
              }}
            >
              Back
            </Button>
            <Button
              type="button"
              variant={approve ? "default" : "destructive"}
              disabled={pending}
              onClick={() => submit(decision, remarks.trim())}
            >
              {pending && (
                <LoaderCircle
                  className="animate-spin"
                  aria-hidden="true"
                  data-icon="inline-start"
                />
              )}
              {pending ? "Recording…" : "Confirm & Record"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
          {canReject && (
            <Button
              type="button"
              variant="destructive"
              onClick={() => choose("REJECTED")}
            >
              Reject Request
            </Button>
          )}
          {canApprove && (
            <Button
              type="button"
              variant="default"
              onClick={() => choose("APPROVED")}
            >
              Approve Request
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

export function RequestSheetCancel({ requestId, close }: { requestId: number; close: () => void }) {
  return <CancelAssetRequest id={requestId} onSaved={close} />;
}
