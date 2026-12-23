import { Eye, EyeOff, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ConfirmAction } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { todayDate } from "@/lib/calendar-date";
import { api, errorMessage } from "@/lib/api";
import { RecordAction } from "@/shared/record-action";
import type { RowActionDialog } from "@/shared/record-row-menu";
import { useRecords } from "@/shared/workflow-ui";
import {
  canAssignSeat,
  licenseDetailQuery,
  type License,
  type LicenseDetail,
} from "../license-records";
import { type Person, nameOf } from "@/lib/record-format";

interface Employee extends Person {
  email: string;
}

export function LicenseKey({
  license,
  canManage,
}: {
  license: License;
  canManage: boolean;
}) {
  const [key, setKey] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function reveal() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setFailure(null);
    try {
      const { data } = await api<{ licenseKey: string }>(
        `/licenses/${license.id}/reveal-key`,
        { method: "POST", signal: controller.signal },
      );
      if (!controller.signal.aborted) setKey(data.licenseKey);
    } catch (error) {
      if (!controller.signal.aborted) setFailure(errorMessage(error));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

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
            <Button size="sm" variant="outline" onClick={() => setKey(null)}>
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

export function AssignSeat({
  license,
  onSaved,
  dialog,
}: {
  license: License | LicenseDetail;
  onSaved?: () => void;
  dialog?: RowActionDialog;
}) {
  const [open, setOpen] = useState(false);
  const control = dialog?.control ?? { open, onOpenChange: setOpen };
  const supplied = "assignments" in license ? license : undefined;
  const detail = useQuery({
    ...licenseDetailQuery(license.id),
    enabled: control.open && !supplied,
  });
  const current = supplied ?? (detail.isSuccess ? detail.data : undefined);
  const today = todayDate();
  const eligibleLicense = current && canAssignSeat(current, today);
  const employees = useRecords<Employee>(
    "/users",
    control.open && Boolean(eligibleLicense),
    { isActive: true },
  );
  const occupied = new Set(
    current?.assignments
      .filter((seat) => !seat.revokedAt)
      .map((seat) => seat.assignedTo.id),
  );
  const eligible = eligibleLicense
    ? (employees.data ?? []).filter((employee) => !occupied.has(employee.id))
    : [];
  const description =
    !current && detail.isError
      ? errorMessage(detail.error)
      : !current
        ? "Loading license seat availability."
        : !eligibleLicense
          ? "This license has no seats available to assign."
          : employees.isError
            ? errorMessage(employees.error)
            : employees.isPending
              ? "Loading active employees."
              : !eligible.length
                ? "No eligible active employees are available."
                : `${current.name} · ${current.availableSeats} ${current.availableSeats === 1 ? "seat" : "seats"} left`;

  return (
    <RecordAction
      compact
      responsive
      label="Assign License Seat"
      description={description}
      onSaved={onSaved}
      successMessage={`${license.name} seat assigned`}
      control={control}
      onCloseAutoFocus={dialog?.onCloseAutoFocus}
      trigger={
        dialog ? null : (
          <Button disabled={!canAssignSeat(license, today)}>
            <Users data-icon="inline-start" />
            Assign Seat
          </Button>
        )
      }
      endpoint={`/licenses/${license.id}/assign`}
      submitLabel="Assign Seat"
      cancelButton
      fields={[
        {
          name: "userId",
          label: "Active Employee",
          type: "select",
          required: true,
          encode: Number,
          options: eligible.map((employee) => ({
            value: String(employee.id),
            label: `${nameOf(employee)} · ${employee.email}`,
          })),
        },
      ]}
    />
  );
}
