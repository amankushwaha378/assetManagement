import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmAction, ErrorState } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { User } from "@/features/auth";
import { AssignmentReturnAction, isReturnOpen } from "@/features/returns";
import { errorMessage } from "@/lib/api";
import { stamp } from "@/lib/record-format";
import { DetailSection } from "@/shared/asset-ui";
import { DetailLink } from "@/shared/detail-navigation";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import { modelOf } from "@/shared/workflow-ui";
import { assignmentCode } from "../lib/assignments.format";
import {
  useAssignmentDetail,
  useAssignmentReturns,
  useConfirmAssignmentReceipt,
} from "../hooks/useAssignments";

const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "medium",
});
const assignmentDetailColumns = "@sm/assignment-details:grid-cols-2";

function AssignmentTime({ value }: { value: string }) {
  return (
    <time className="tabular-nums" dateTime={value}>
      {dateTime.format(new Date(value))}
    </time>
  );
}

export function AssignmentDetails({
  id,
  user,
  close,
  restoreFocus,
}: {
  id: number | null;
  user: User;
  close: () => void;
  restoreFocus: () => void;
}) {
  const detail = useAssignmentDetail(id);
  const record = detail.data;
  const awaitingReceipt =
    record && !record.returnedAt && !record.receiptConfirmed;
  const canConfirm = awaitingReceipt && record.assignedTo.id === user.id;
  const canStartReturn = Boolean(
    record &&
    !record.returnedAt &&
    !record.lossReportId &&
    record.asset.status !== "LOST",
  );
  const returns = useAssignmentReturns(id, canStartReturn && !detail.isError);
  const receiptConfirmation = useConfirmAssignmentReceipt();
  const pendingReturn = canStartReturn
    ? returns.data?.find(({ status }) => isReturnOpen(status))
    : undefined;
  const signedAt = record?.receiptConfirmed ? record.signature?.signedAt : null;
  return (
    <Sheet
      open={id !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close assignment details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle>Assignment Details</SheetTitle>
          <SheetDescription className="dash-mono">
            {id === null ? "Custody record" : assignmentCode(id)}
          </SheetDescription>
        </SheetHeader>
        <SheetBody className="@container/assignment-details">
          {detail.isPending && (
            <div
              className="grid gap-3"
              role="status"
              aria-label="Loading assignment details"
            >
              <Skeleton className="h-24" />
              <Skeleton className="h-40" />
              <Skeleton className="h-24" />
            </div>
          )}
          {detail.isError && (
            <ErrorState
              message={errorMessage(detail.error)}
              retry={() => void detail.refetch()}
            />
          )}
          {record && !detail.isError && (
            <>
              <DetailSection
                title="Asset and Employee"
                fieldsClassName={assignmentDetailColumns}
                fields={[
                  {
                    label: "Asset",
                    value: (
                      <>
                        <DetailLink
                          className="text-primary underline-offset-4 hover:underline focus-visible:underline"
                          to={`/inventory/${record.assetId}`}
                        >
                          {modelOf(record.asset)}
                        </DetailLink>
                        <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
                          {record.asset.assetTag}
                        </span>
                      </>
                    ),
                  },
                  {
                    label: "Assigned Employee",
                    value: (
                      <>
                        <UserProfileLink person={record.assignedTo} />
                        {record.assignedTo.department && (
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {record.assignedTo.department.name}
                          </span>
                        )}
                      </>
                    ),
                  },
                ]}
              />
              <DetailSection
                title="Custody Details"
                fieldsClassName={assignmentDetailColumns}
                fields={[
                  {
                    label: "Assigned By",
                    value: <UserProfileLink person={record.assignedBy} />,
                  },
                  {
                    label: "Linked Request",
                    value: record.requestId
                      ? `REQ-${record.requestId}`
                      : "Direct assignment",
                  },
                  {
                    label: "Assignment Date",
                    value: <AssignmentTime value={record.assignedAt} />,
                  },
                  {
                    label: "Expected Return Date",
                    value: record.expectedReturnDate ? (
                      <time dateTime={record.expectedReturnDate}>
                        {stamp(record.expectedReturnDate)}
                      </time>
                    ) : (
                      "Indefinite"
                    ),
                  },
                  ...(record.returnedAt
                    ? [
                        {
                          label: record.lossReportId
                            ? "Closed Due to Loss"
                            : "Return Date",
                          value: <AssignmentTime value={record.returnedAt} />,
                        },
                      ]
                    : []),
                  {
                    label: "Assignment Reason",
                    fullWidth: true,
                    value: (
                      <span className="whitespace-pre-wrap">
                        {record.assignmentReason ||
                          (record.requestId
                            ? "Fulfilling an approved asset request."
                            : "-")}
                      </span>
                    ),
                  },
                ]}
              />
              <DetailSection
                title="Receipt Confirmation"
                fieldsClassName={assignmentDetailColumns}
                fields={[
                  {
                    label: "Status",
                    fullWidth: !signedAt,
                    value: (
                      <>
                        <DashStatus
                          label={
                            record.receiptConfirmed
                              ? "Confirmed"
                              : record.returnedAt
                                ? "Unconfirmed"
                                : "Pending Receipt"
                          }
                          tone={
                            record.receiptConfirmed
                              ? "positive"
                              : record.returnedAt
                                ? "neutral"
                                : "warning"
                          }
                        />
                        {!signedAt && (
                          <p className="mt-2 font-normal text-muted-foreground">
                            {record.receiptConfirmed ? (
                              record.receiptConfirmedAt ? (
                                <>
                                  Confirmed on{" "}
                                  <AssignmentTime
                                    value={record.receiptConfirmedAt}
                                  />
                                  .
                                </>
                              ) : (
                                "Receipt confirmed."
                              )
                            ) : record.returnedAt ? (
                              "Closed without receipt confirmation."
                            ) : (
                              "Awaiting employee confirmation."
                            )}
                          </p>
                        )}
                      </>
                    ),
                  },
                  ...(signedAt && record.signature
                    ? [
                        {
                          label: "Signed By",
                          value: (
                            <UserProfileLink
                              person={record.assignedTo}
                              label={record.signature.signedName ?? undefined}
                            />
                          ),
                        },
                        {
                          label: "Signed At",
                          value: <AssignmentTime value={signedAt} />,
                        },
                        {
                          label: "Policy Version",
                          value: `v${record.signature.policyVersion}`,
                        },
                      ]
                    : []),
                ]}
              />
            </>
          )}
        </SheetBody>
        {record && !detail.isError && (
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
        )}
      </SheetContent>
    </Sheet>
  );
}
