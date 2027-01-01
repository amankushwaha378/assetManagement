import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Users } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ConfirmAction, ErrorState } from "@/components/common/feedback";
import { DialogForm } from "@/components/forms/dialog-form";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { assignSeatSchema, licenseSchema, type LicenseFormValues } from "../lib/license.schema";
import { canAssignSeat } from "../lib/license-status";
import type { License, LicenseDetail, LicenseEmployee, LicenseInput, Seat } from "../lib/licenses.types";

function LicenseForm({ license, onCancel, onSaved }: {
  license?: License;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const saveLicense = useSaveLicense(license?.id);
  const [initial] = useState(license);
  const form = useForm<LicenseFormValues>({
    resolver: zodResolver(licenseSchema(initial)),
    defaultValues: {
      name: initial?.name ?? "",
      vendor: initial?.vendor ?? "",
      licenseKey: "",
      totalSeats: initial ? String(initial.totalSeats) : "",
      purchaseDate: initial?.purchaseDate ?? "",
      expiryDate: initial?.expiryDate ?? "",
      cost: initial?.cost ?? "",
    },
  });
  const pending = form.formState.isSubmitting;
  const fields = { control: form.control, disabled: pending };

  async function handleSubmit(values: LicenseFormValues) {
    const payload: LicenseInput = {
      name: values.name,
      vendor: values.vendor,
      licenseKey: values.licenseKey || undefined,
      totalSeats: Number(values.totalSeats),
      cost: values.cost ? Number(values.cost) : undefined,
    };
    // Omit stored dates on edit so older dates can be kept when saving other fields.
    if (values.purchaseDate && values.purchaseDate !== initial?.purchaseDate) {
      payload.purchaseDate = values.purchaseDate;
    }
    if (values.expiryDate && values.expiryDate !== initial?.expiryDate) {
      payload.expiryDate = values.expiryDate;
    }

    form.clearErrors("root");
    try {
      const result = await saveLicense(payload);
      toast.success(license ? `${license.name} updated` : result.message ?? "Changes saved");
    } catch (error) {
      form.setError("root", { message: errorMessage(error) });
      return;
    }
    onSaved();
  }

  return (
    <DialogForm noValidate className="grid gap-4" onSubmit={form.handleSubmit(handleSubmit)}>
      <div className="grid items-start gap-x-5 gap-y-4 sm:grid-cols-2">
        <FormField {...fields} name="name" label="Software Name" required />
        <FormField {...fields} name="vendor" label="Vendor" required />
        <FormField
          {...fields}
          name="licenseKey"
          label={license ? "New License Key (Optional)" : "License Key"}
          type="password"
          required={!license}
        />
        <FormField {...fields} name="totalSeats" label="Total Seats" type="number" required />
        <FormField {...fields} name="purchaseDate" label="Purchase Date" type="date" todayLimit="min" />
        <FormField {...fields} name="expiryDate" label="Expiry Date" type="date" todayLimit="min" />
        <FormField {...fields} name="cost" label="Cost (USD)" type="number" />
      </div>
      {form.formState.errors.root?.message && (
        <ErrorState message={form.formState.errors.root.message} />
      )}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <SubmitButton pending={pending}>Save License</SubmitButton>
      </DialogFooter>
    </DialogForm>
  );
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
  return (
    <Dialog open={control.open} onOpenChange={control.onOpenChange}>
      <DialogContent className="max-w-[38rem] responsive-workflow-dialog" onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>Edit License</DialogTitle>
          <DialogDescription>Enter the record details.</DialogDescription>
        </DialogHeader>
        <LicenseForm
          license={license}
          onCancel={() => control.onOpenChange(false)}
          onSaved={() => {
            control.onOpenChange(false);
            onSaved?.();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

export function CreateLicense() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus data-icon="inline-start" />
          Add License
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-[38rem] responsive-workflow-dialog">
        <DialogHeader>
          <DialogTitle>Add Software License</DialogTitle>
          <DialogDescription>Enter the record details.</DialogDescription>
        </DialogHeader>
        <LicenseForm onCancel={() => setOpen(false)} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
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
    <Dialog open={control.open} onOpenChange={control.onOpenChange}>
      {!dialog && (
        <DialogTrigger asChild>
          <Button disabled={!canAssignSeat(license, today)}>
            <Users data-icon="inline-start" />
            Assign Seat
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="responsive-workflow-dialog" onCloseAutoFocus={dialog?.onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>Assign License Seat</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <AssignSeatForm
          license={license}
          employees={eligible}
          onCancel={() => control.onOpenChange(false)}
          onSaved={() => {
            control.onOpenChange(false);
            onSaved?.();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function AssignSeatForm({ license, employees, onCancel, onSaved }: {
  license: License;
  employees: LicenseEmployee[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const assignment = useAssignLicenseSeat(license.id);
  const form = useForm({
    resolver: zodResolver(assignSeatSchema),
    defaultValues: { userId: "" },
  });
  const pending = form.formState.isSubmitting;

  return (
    <DialogForm
      noValidate
      className="grid gap-4"
      onSubmit={form.handleSubmit(async ({ userId }) => {
        form.clearErrors("root");
        try {
          await assignment.mutateAsync(Number(userId));
        } catch (error) {
          form.setError("root", { message: errorMessage(error) });
          return;
        }
        toast.success(`${license.name} seat assigned`);
        onSaved();
      })}
    >
      <FormField
        control={form.control}
        name="userId"
        label="Active Employee"
        type="select"
        required
        disabled={pending}
        wrapSelectLabel
        options={employees.map((employee) => ({
          value: String(employee.id),
          label: `${nameOf(employee)} · ${employee.email}`,
        }))}
      />
      {form.formState.errors.root?.message && (
        <ErrorState message={form.formState.errors.root.message} />
      )}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <SubmitButton pending={pending}>Assign Seat</SubmitButton>
      </DialogFooter>
    </DialogForm>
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
