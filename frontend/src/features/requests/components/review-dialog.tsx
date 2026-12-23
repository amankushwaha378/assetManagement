import { Check, CircleX, Info, LoaderCircle, X } from "lucide-react";
import { useCallback, useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { User } from "@/features/auth/session";
import { ApiError, errorMessage } from "@/lib/api";
import { DetailSection } from "@/shared/asset-ui";
import { useRecordMutation } from "@/shared/record-action";
import type {
  RecordRowAction,
  RowActionDialog,
} from "@/shared/record-row-menu";
import { UserProfileLink } from "@/shared/user-profile-link";
import { statusInfo } from "../request-status";
import {
  requestCode,
  type AssetRequest,
  type ReviewDecision,
} from "../requests";
import { departmentLabel, modelLabel, QueueStatus } from "./approval-display";
import { stamp } from "@/lib/record-format";
import { CancelAssetRequest } from "./cancel-asset-request";

type ReviewView = "approvals" | "all";

function requestReviewPermissions(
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

function useRequestReview(close: () => void, refresh: () => void) {
  const review = useRecordMutation();

  function submit(id: number, decision: ReviewDecision, remarks: string) {
    review.mutate(
      {
        endpoint: `/requests/${id}/review`,
        method: "POST",
        body: { decision, remarks: remarks || undefined },
      },
      {
        onSuccess: () => {
          toast.success(`${requestCode(id)} ${decision.toLowerCase()}`);
          close();
        },
        onError: (error) => {
          if (error instanceof ApiError && [400, 409].includes(error.status)) {
            refresh();
          }
        },
      },
    );
  }

  return { ...review, submit };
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
  const review = useRequestReview(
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

function ReviewForm({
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
              variant={approve ? "success" : "destructive"}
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
              variant="success"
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
  const review = useRequestReview(close, refresh);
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
              <p className="flex items-start gap-2 rounded-sm border bg-[var(--info-surface)] p-3 text-sm text-[var(--info-text)]">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {statusInfo[row.status].context}
              </p>
            )}
            {children}
          </SheetBody>
        )}
        {row && permissions.cancel && !recordingDecision && (
          <SheetFooter>
            <CancelAssetRequest id={row.id} onSaved={close} />
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
