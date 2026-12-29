import { Link } from "react-router-dom";
import { ErrorState } from "@/components/common/feedback";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { errorMessage } from "@/lib/api";
import { stamp, formatStatus } from "@/lib/record-format";
import { DashStatus } from "@/shared/stitch-status";
import { UserProfileLink } from "@/shared/user-profile-link";
import { useRequestDetails } from "@/hooks/useRequests";
import { statusInfo } from "@/features/requests/lib/request-status";
import { requestCode, requestedModelName as modelName } from "@/features/requests/lib/requests.format";
import type { DetailsSelection } from "@/features/requests/lib/requests.types";
import { CancelAssetRequest } from "@/features/requests/components/cancel-asset-request";

export function PersonalRequestDrawer({ row, close, returnFocus }: DetailsSelection) {
  const requestDetails = useRequestDetails(
    row?.id,
    row?.status === "PENDING" || row?.status === "FULFILLED",
  );
  const pendingApprover = requestDetails.data?.data.pendingApprover;
  return (
    <Sheet
      open={Boolean(row)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close request details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus();
        }}
      >
        {row && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-primary">
                  {requestCode(row.id)}
                </span>
                <DashStatus
                  label={formatStatus(row.status)}
                  tone={statusInfo[row.status].tone}
                />
              </div>
              <SheetTitle>
                {row.category.name} ·{" "}
                {row.model ? modelName(row.model) : "Any eligible model"}
              </SheetTitle>
              <SheetDescription>
                Submitted{" "}
                <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
              </SheetDescription>
            </SheetHeader>
            <SheetBody>
              {row.status === "PENDING" && (
                <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
                  <p className="flex-1 basis-48 text-xs text-muted-foreground">
                    This request is still awaiting approval and can be
                    withdrawn.
                  </p>
                  <CancelAssetRequest id={row.id} onSaved={close} />
                </section>
              )}
              <section className="grid gap-3 rounded-xl border bg-card p-4">
                <h3 className="font-heading text-base font-semibold">
                  Request Details
                </h3>
                <dl className="grid grid-cols-1 gap-3 text-sm wrap-anywhere sm:grid-cols-2">
                  <div className="min-w-0">
                    <dt className="dash-label">Asset Category</dt>
                    <dd className="mt-1">{row.category.name}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="dash-label">Requested Model</dt>
                    <dd className="mt-1">
                      {row.model ? modelName(row.model) : "Any eligible model"}
                    </dd>
                  </div>
                  <div className="col-span-full min-w-0 border-t pt-2">
                    <dt className="dash-label">Reason</dt>
                    <dd className="mt-1 whitespace-pre-wrap">{row.reason}</dd>
                  </div>
                  {row.status === "CANCELLED" && (
                    <div className="col-span-full min-w-0 border-t pt-2">
                      <dt className="dash-label">Cancellation Reason</dt>
                      <dd className="mt-1 whitespace-pre-wrap">
                        {row.cancellationReason ?? "No reason recorded"}
                      </dd>
                    </div>
                  )}
                  <div className="col-span-full min-w-0 border-t pt-2">
                    <dt className="dash-label">Specifications</dt>
                    <dd className="mt-1 whitespace-pre-wrap text-muted-foreground">
                      {row.specifications || "No specifications provided"}
                    </dd>
                  </div>
                </dl>
              </section>
              <section className="grid gap-3 rounded-xl border bg-card p-4">
                <h3 className="font-heading text-base font-semibold">
                  Approval Decision
                </h3>
                {row.approvals.length ? (
                  row.approvals.map((approval) => (
                    <dl
                      key={approval.id}
                      className="grid grid-cols-1 gap-3 border-t pt-3 text-sm wrap-anywhere sm:grid-cols-2"
                    >
                      <div>
                        <dt className="dash-label">
                          {approval.decision === "APPROVED"
                            ? "Approved by"
                            : "Rejected by"}
                        </dt>
                        <dd className="mt-1">
                          <UserProfileLink person={approval.approver} />
                        </dd>
                      </div>
                      <div>
                        <dt className="dash-label">Decision Date</dt>
                        <dd className="mt-1 flex flex-wrap items-center gap-2">
                          <time
                            dateTime={approval.decidedAt}
                            className="dash-mono"
                          >
                            {stamp(approval.decidedAt)}
                          </time>
                          <DashStatus
                            label={formatStatus(approval.decision)}
                            tone={statusInfo[approval.decision].tone}
                          />
                        </dd>
                      </div>
                      {approval.remarks && (
                        <div className="col-span-full min-w-0">
                          <dt className="dash-label">Remarks</dt>
                          <dd className="mt-1 whitespace-pre-wrap text-muted-foreground">
                            {approval.remarks}
                          </dd>
                        </div>
                      )}
                    </dl>
                  ))
                ) : row.status === "PENDING" ? (
                  <dl className="border-t pt-3 text-sm wrap-anywhere">
                    <dt className="dash-label">Approver</dt>
                    <dd className="mt-1">
                      {requestDetails.isPending && (
                        <p
                          role="status"
                          className="text-xs text-muted-foreground"
                        >
                          Loading approver.
                        </p>
                      )}
                      {requestDetails.isError && (
                        <ErrorState
                          message={errorMessage(requestDetails.error)}
                          retry={() => void requestDetails.refetch()}
                        />
                      )}
                      {requestDetails.isSuccess &&
                        (pendingApprover ? (
                          <UserProfileLink person={pendingApprover} />
                        ) : (
                          "An administrator can review this request."
                        ))}
                    </dd>
                  </dl>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No approval decision recorded.
                  </p>
                )}
              </section>
              {row.status === "FULFILLED" && (
                <section className="grid gap-3 rounded-xl border border-[var(--dash-available)]/40 bg-[var(--positive-surface)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-heading text-base font-semibold text-[var(--positive-text)]">
                      Fulfillment &amp; Assignment
                    </h3>
                    <Link
                      to="/my/assets"
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      View in My Assets
                    </Link>
                  </div>
                  {requestDetails.isPending && (
                    <p role="status" className="text-xs text-muted-foreground">
                      Loading assignment details…
                    </p>
                  )}
                  {requestDetails.isError && (
                    <ErrorState
                      message={errorMessage(requestDetails.error)}
                      retry={() => void requestDetails.refetch()}
                    />
                  )}
                  {requestDetails.data?.data.assignments.map(
                    ({
                      id,
                      asset,
                      assignedAt,
                      receiptConfirmed,
                      returnedAt,
                    }) => (
                      <dl
                        key={id}
                        className="grid grid-cols-1 gap-3 border-t pt-3 text-xs wrap-anywhere sm:grid-cols-3"
                      >
                        <div>
                          <dt className="dash-label">Asset Tag</dt>
                          <dd className="mt-1 font-mono text-primary">
                            {asset.assetTag}
                          </dd>
                        </div>
                        <div>
                          <dt className="dash-label">Assigned Date</dt>
                          <dd className="mt-1 font-mono">
                            <time dateTime={assignedAt}>
                              {stamp(assignedAt)}
                            </time>
                          </dd>
                        </div>
                        <div>
                          <dt className="dash-label">
                            {returnedAt ? "Custody" : "Receipt"}
                          </dt>
                          <dd className="mt-1">
                            {returnedAt
                              ? `Returned ${stamp(returnedAt)}`
                              : receiptConfirmed
                                ? "Confirmed"
                                : "Awaiting confirmation"}
                          </dd>
                        </div>
                      </dl>
                    ),
                  )}
                </section>
              )}
            </SheetBody>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
