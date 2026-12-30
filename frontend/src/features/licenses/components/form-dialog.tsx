import { Plus, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmAction } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { RecordAction } from "@/shared/record-action";
import type { RowActionDialog } from "@/shared/record-row-menu";
import {
  useAssignLicenseSeat,
  useLicenseDetail,
  useLicenseEmployees,
  useRevokeLicenseSeat,
  useSaveLicense,
} from "@/hooks/useLicenses";
import { errorMessage } from "@/lib/api";
import { todayDate } from "@/lib/calendar-date";
import { nameOf } from "@/lib/record-format";
import { createFields, editFields } from "../lib/license-fields";
import { canAssignSeat } from "../lib/license-status";
import type { License, LicenseDetail, LicenseInput, Seat } from "../lib/licenses.types";

function licenseInput(fields: Record<string, unknown>): LicenseInput {
  return {
    name: fields.name as string,
    vendor: fields.vendor as string,
    licenseKey: fields.licenseKey as string | undefined,
    totalSeats: fields.totalSeats as number,
    purchaseDate: fields.purchaseDate as string | undefined,
    expiryDate: fields.expiryDate as string | undefined,
    cost: fields.cost as number | undefined,
  };
}

export function EditLicense({
  license,
  control,
  onCloseAutoFocus,
  onSaved,
}: {
  license: License;
  control: RowActionDialog["control"];
  onCloseAutoFocus: RowActionDialog["onCloseAutoFocus"];
  onSaved?: () => void;
}) {
  const saveLicense = useSaveLicense(license.id);
  const initial = Object.fromEntries(
    editFields.flatMap(({ name }) => {
      const value = license[name as keyof License];
      return name !== "licenseKey" && value != null
        ? [[name, String(value)]]
        : [];
    }),
  );
  return (
    <RecordAction
      compact
      responsive
      label="Edit License"
      method="PATCH"
      save={(body) => saveLicense(licenseInput(body))}
      onSaved={onSaved}
      successMessage={`${license.name} updated`}
      fields={editFields}
      initial={initial}
      submitLabel="Save License"
      cancelButton
      twoColumns
      trigger={null}
      control={control}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  );
}

export function CreateLicense() {
  const saveLicense = useSaveLicense();
  return (
    <RecordAction
      responsive
      label="Add Software License"
      save={(body) => saveLicense(licenseInput(body))}
      fields={createFields}
      submitLabel="Save License"
      cancelButton
      twoColumns
      trigger={
        <Button>
          <Plus data-icon="inline-start" />
          Add License
        </Button>
      }
    />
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
  const detail = useLicenseDetail(license.id, false, control.open && !supplied);
  const current = supplied ?? (detail.isSuccess ? detail.data : undefined);
  const today = todayDate();
  const eligibleLicense = current && canAssignSeat(current, today);
  const employees = useLicenseEmployees(control.open && Boolean(eligibleLicense));
  const assignment = useAssignLicenseSeat(license.id);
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
      save={({ userId }) => assignment.mutateAsync(userId as number)}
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

export function RevokeSeat({ seat, license, onSaved }: {
  seat: Seat;
  license: License;
  onSaved: () => void;
}) {
  const mutation = useRevokeLicenseSeat();
  return (
    <ConfirmAction
      variant="destructive"
      title="Revoke Seat"
      confirmLabel="Revoke Seat"
      description={`Remove ${nameOf(seat.assignedTo)}'s access to ${license.name}?`}
      trigger={<Button variant="destructive" size="sm" disabled={mutation.isPending}>Revoke Seat</Button>}
      onConfirm={async () => {
        await mutation.mutateAsync(seat.id);
        toast.success(`${license.name} seat revoked for ${nameOf(seat.assignedTo)}`);
        onSaved();
      }}
    />
  );
}
