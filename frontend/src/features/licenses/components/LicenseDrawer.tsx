import { MoreHorizontal, Pencil } from "lucide-react";
import { useRef, useState } from "react";
import { UserProfileLink } from "@/shared/user-profile-link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell } from "@/components/ui/table";
import { errorMessage } from "@/lib/api";
import { isOperator, type User } from "@/features/auth";
import { ErrorState } from "@/components/common/feedback";
import { DashStatus } from "@/shared/stitch-status";
import { WorkflowTable } from "@/shared/workflow-ui";
import { stamp } from "@/lib/record-format";
import { useLicenseDetail } from "../hooks/useLicenses";
import { formatCost } from "../lib/license-format";
import { statusOf } from "../lib/license-status";
import type { License } from "../lib/licenses.types";
import { EditLicense } from "./LicenseForm";
import { LicenseKey } from "./LicenseKey";
import { LicenseStatus } from "./LicenseStatus";
import { AssignSeat, RevokeSeat } from "./SeatActions";

const seatColumns = {
  "Assigned By": "medium",
  "Assigned Date": "medium",
} as const;

export function LicenseDrawer({
  row,
  user,
  today,
  close,
  restoreFocus,
}: {
  row?: License;
  user: User;
  today: number;
  close: () => void;
  restoreFocus: () => void;
}) {
  const [showRevoked, setShowRevoked] = useState(false);
  const [seatPage, setSeatPage] = useState(1);
  const [keyVersion, setKeyVersion] = useState(0);
  const [editing, setEditing] = useState(false);
  const optionsButton = useRef<HTMLButtonElement>(null);
  const canManage = isOperator(user);
  const includeRevoked = canManage && showRevoked;
  const detail = useLicenseDetail(row?.id, includeRevoked);
  const license = detail.data ?? row;
  const expired = license && statusOf(license.expiryDate, today) === "expired";
  const seatCount =
    license && license.totalSeats > 0
      ? Math.round((100 * license.seatsUsed) / license.totalSeats)
      : 0;
  function closeDrawer() {
    setEditing(false);
    setShowRevoked(false);
    setSeatPage(1);
    close();
  }

  return (
    <Sheet
      open={Boolean(row)}
      onOpenChange={(open) => {
        if (!open) closeDrawer();
      }}
    >
      <SheetContent
        className="max-w-[42rem]"
        closeLabel="Close license details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        {license && row && (
          <>
            <SheetHeader className="flex-row flex-wrap items-start justify-between">
              <div className="min-w-0">
                <SheetTitle>{license.name}</SheetTitle>
                <SheetDescription className="mt-1 flex flex-wrap items-center gap-2">
                  {license.vendor}
                  <LicenseStatus expiry={license.expiryDate} today={today} />
                </SheetDescription>
              </div>
              {canManage && (
                <div className="flex flex-wrap items-center gap-2">
                  {!expired && detail.data && (
                    <AssignSeat license={detail.data} onSaved={closeDrawer} />
                  )}
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                      <Button
                        ref={optionsButton}
                        type="button"
                        variant="outline"
                        size="icon"
                        className="pointer-coarse:size-11"
                        aria-label="More license actions"
                        title="More license actions"
                      >
                        <MoreHorizontal aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      onCloseAutoFocus={(event) => {
                        if (editing) event.preventDefault();
                      }}
                    >
                      <DropdownMenuItem
                        onSelect={() => {
                          setKeyVersion((version) => version + 1);
                          setEditing(true);
                        }}
                      >
                        <Pencil aria-hidden="true" />
                        Edit License
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <EditLicense
                    license={license}
                    onSaved={closeDrawer}
                    control={{ open: editing, onOpenChange: setEditing }}
                    onCloseAutoFocus={(event) => {
                      event.preventDefault();
                      optionsButton.current?.focus();
                    }}
                  />
                </div>
              )}
            </SheetHeader>
            <SheetBody
              data-fit-table="fill"
              className="@container/license-details"
            >
              <section className="dash-panel grid gap-3 bg-[var(--dash-raised)] p-4">
                <div>
                  <h3 className="dash-title">Seat Utilization</h3>
                  <p className="dash-mono mt-1">
                    {license.seatsUsed} / {license.totalSeats} seats used (
                    {seatCount}%)
                  </p>
                </div>
                <div
                  role="progressbar"
                  aria-label="Seat utilization"
                  aria-valuenow={Math.min(100, seatCount)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 overflow-hidden rounded-sm bg-muted"
                >
                  <div
                    className={
                      seatCount >= 90
                        ? "h-full bg-[var(--dash-warning)]"
                        : "h-full bg-primary"
                    }
                    style={{ width: `${Math.min(100, seatCount)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {expired
                    ? "Renew this license to assign more seats."
                    : license.availableSeats > 0
                      ? `${license.availableSeats} ${license.availableSeats === 1 ? "seat" : "seats"} available for allocation`
                      : "All seats allocated"}
                </p>
              </section>
              <dl className="dash-panel grid grid-cols-2 gap-3 wrap-anywhere bg-[var(--dash-raised)] p-4 @sm/license-details:grid-cols-3">
                <div>
                  <dt className="dash-label">Purchase Date</dt>
                  <dd className="dash-mono mt-1">
                    {stamp(license.purchaseDate)}
                  </dd>
                </div>
                <div>
                  <dt className="dash-label">Expiry Date</dt>
                  <dd className="dash-mono mt-1">
                    {license.expiryDate
                      ? stamp(license.expiryDate)
                      : "No expiry"}
                  </dd>
                </div>
                <div>
                  <dt className="dash-label">Cost</dt>
                  <dd className="dash-mono mt-1">{formatCost(license.cost)}</dd>
                </div>
              </dl>
              <LicenseKey
                key={`${license.id}-${keyVersion}`}
                license={license}
                canManage={canManage}
              />
              <section className="dash-panel overflow-hidden">
                {canManage && (showRevoked || detail.data?.hasRevokedSeats) && (
                  <label className="flex w-fit items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      checked={showRevoked}
                      onChange={(event) => {
                        setShowRevoked(event.target.checked);
                        setSeatPage(1);
                      }}
                    />
                    Include revoked seats
                  </label>
                )}
                {detail.isError ? (
                  <div className="p-4">
                    <ErrorState
                      message={errorMessage(detail.error)}
                      retry={() => void detail.refetch()}
                    />
                  </div>
                ) : detail.isPending ? (
                  <Skeleton
                    className="m-4 h-20"
                    aria-label="Loading assigned users"
                  />
                ) : (
                  <WorkflowTable
                    title="Assigned Users"
                    unit="seats"
                    rows={detail.data?.assignments ?? []}
                    embedded
                    compact
                    columnPriorities={seatColumns}
                    page={seatPage}
                    setPage={setSeatPage}
                    loading={false}
                    retry={() => void detail.refetch()}
                    headers={[
                      "Assigned To",
                      "Assigned By",
                      "Assigned Date",
                      "Status",
                      ...(canManage ? ["Actions"] : []),
                    ]}
                    empty="No seat assignments recorded for this view"
                    render={(seat) => (
                      <>
                        <TableCell className="text-xs wrap-anywhere whitespace-normal">
                          <UserProfileLink person={seat.assignedTo} />
                          <p className="text-muted-foreground">
                            {seat.assignedTo.email}
                          </p>
                          <p className="mt-1 text-muted-foreground @min-[36rem]/responsive-table:hidden">
                            Assigned by{" "}
                            <UserProfileLink person={seat.assignedBy} /> ·{" "}
                            {stamp(seat.assignedAt)}
                          </p>
                        </TableCell>
                        <TableCell
                          data-column-priority={seatColumns["Assigned By"]}
                          className="text-xs"
                        >
                          <UserProfileLink person={seat.assignedBy} />
                        </TableCell>
                        <TableCell
                          data-column-priority={seatColumns["Assigned Date"]}
                          className="dash-mono"
                        >
                          {stamp(seat.assignedAt)}
                        </TableCell>
                        <TableCell>
                          <DashStatus
                            label={seat.revokedAt ? "Revoked" : "Active"}
                            tone={seat.revokedAt ? "neutral" : "positive"}
                          />
                        </TableCell>
                        {canManage && (
                          <TableCell className="text-right">
                            {seat.revokedAt ? (
                              <time
                                className="dash-mono"
                                dateTime={seat.revokedAt}
                              >
                                {stamp(seat.revokedAt)}
                              </time>
                            ) : (
                              <RevokeSeat seat={seat} license={license} onSaved={closeDrawer} />
                            )}
                          </TableCell>
                        )}
                      </>
                    )}
                  />
                )}
              </section>
            </SheetBody>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
