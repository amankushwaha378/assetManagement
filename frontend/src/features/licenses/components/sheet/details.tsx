import { Eye, EyeOff } from "lucide-react";
import { ConfirmAction, ErrorState } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { type useLicenseDetail, useLicenseKeyReveal } from "@/hooks/useLicenses";
import { errorMessage } from "@/lib/api";
import { stamp } from "@/lib/record-format";
import { formatCost } from "../../lib/license-format";
import type { License } from "../../lib/licenses.types";
import { AssignedUsersTable } from "./assigned-users-table";

export function LicenseSheetDetails({
  license,
  detail,
  expired,
  canManage,
  keyVersion,
  showRevoked,
  setShowRevoked,
  seatPage,
  setSeatPage,
  closeDrawer,
}: {
  license: License;
  detail: ReturnType<typeof useLicenseDetail>;
  expired: boolean;
  canManage: boolean;
  keyVersion: number;
  showRevoked: boolean;
  setShowRevoked: (show: boolean) => void;
  seatPage: number;
  setSeatPage: (page: number) => void;
  closeDrawer: () => void;
}) {
  const seatCount = license.totalSeats > 0
    ? Math.round((100 * license.seatsUsed) / license.totalSeats)
    : 0;
  return (
    <>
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
          <AssignedUsersTable
            seats={detail.data?.assignments ?? []}
            license={license}
            canManage={canManage}
            page={seatPage}
            setPage={setSeatPage}
            onRevoke={closeDrawer}
          />
        )}
      </section>
    </>
  );
}

function LicenseKey({
  license,
  canManage,
}: {
  license: License;
  canManage: boolean;
}) {
  const { key, pending, failure, reveal, hide } = useLicenseKeyReveal(license.id);
  return (
    <section className="dash-panel grid gap-2 bg-[var(--dash-raised)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="dash-title">License Key</h3>
        <span className="dash-mono" aria-live="polite">
          {key ? "Revealed · Audited" : "Masked by default"}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-[1_1_200px] rounded-sm border bg-[var(--dash-inset)] px-3 py-2 text-xs wrap-anywhere">
          {key ?? license.licenseKeyPreview}
        </code>
        {canManage &&
          (key ? (
            <Button size="sm" variant="outline" onClick={hide}>
              <EyeOff data-icon="inline-start" />
              Hide License Key
            </Button>
          ) : (
            <ConfirmAction
              variant="warning"
              title="Confirm License Key Reveal"
              description="The application records this reveal in the audit log with your account and the license."
              confirmLabel="Confirm & Reveal Key"
              onConfirm={() => void reveal()}
              trigger={
                <Button variant="warning" size="sm" disabled={pending}>
                  <Eye data-icon="inline-start" />
                  {pending ? "Revealing…" : "Reveal License Key"}
                </Button>
              }
            />
          ))}
      </div>
      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}
    </section>
  );
}
