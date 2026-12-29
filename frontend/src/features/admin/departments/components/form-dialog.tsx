import { zodResolver } from "@hookform/resolvers/zod";
import { Building2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
import { DialogForm } from "@/components/forms/dialog-form";
import { FormField, SubmitButton, type Choice } from "@/components/forms/form-field";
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
import {
  useCreateDepartment,
  useDepartmentManagerOptions,
  useUpdateDepartment,
} from "@/hooks/use-departments";
import { errorMessage } from "@/lib/api";
import { nameOf } from "@/lib/record-format";
import { departmentSchema, type DepartmentFormValues } from "../lib/schema";
import type { CreateDepartmentInput, Department } from "../lib/types";

const NO_MANAGER_OPTION: Choice = { value: "none", label: "No manager" };

function DepartmentForm({
  record,
  onCancel,
  onSaved,
}: {
  record?: Department;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const create = useCreateDepartment();
  const update = useUpdateDepartment();
  const managers = useDepartmentManagerOptions();

  const managerOptions: Choice[] = [
    NO_MANAGER_OPTION,
    ...(managers.data ?? []).map((manager) => ({
      value: String(manager.id),
      label: `${nameOf(manager)} · ${manager.email}`,
    })),
  ];

  const form = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentSchema),
    defaultValues: {
      name: record?.name ?? "",
      description: record?.description ?? "",
      managerId: record ? String(record.managerId ?? "none") : "",
    },
  });

  const pending = form.formState.isSubmitting;

  async function handleSubmit(values: DepartmentFormValues) {
    const payload: CreateDepartmentInput = {
      name: values.name,
    };

    if (values.description) {
      payload.description = values.description;
    }

    if (values.managerId) {
      payload.managerId =
        values.managerId === "none" ? null : Number(values.managerId);
    }

    form.clearErrors("root");

    try {
      const result = record
        ? await update.mutateAsync({ id: record.id, body: payload })
        : await create.mutateAsync(payload);
      toast.success(result.message ?? "Changes saved");
      onSaved();
    } catch (error) {
      form.setError("root", { message: errorMessage(error) });
    }
  }

  return (
    <DialogForm
      noValidate
      className="grid gap-4"
      onSubmit={form.handleSubmit(handleSubmit)}
    >
      <div className="grid gap-4">
        <FormField
          control={form.control}
          name="name"
          label="Department Name"
          required
          disabled={pending}
        />
        <FormField
          control={form.control}
          name="description"
          label="Description"
          type="textarea"
          disabled={pending}
        />
        <div className="grid min-w-0 gap-2">
          <FormField
            control={form.control}
            name="managerId"
            label="Department Manager"
            type="select"
            options={managerOptions}
            resetValue={NO_MANAGER_OPTION.value}
            placeholder="Select an active manager"
            wrapSelectLabel
            disabled={pending || !managers.isSuccess}
          />
          {managers.isError && (
            <ErrorState
              message={errorMessage(managers.error)}
              retry={() => void managers.refetch()}
            />
          )}
        </div>
      </div>

      {form.formState.errors.root?.message && (
        <ErrorState message={form.formState.errors.root.message} />
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <SubmitButton pending={pending}>Save Department</SubmitButton>
      </DialogFooter>
    </DialogForm>
  );
}

export function DepartmentFormDialog({
  record,
  onSaved,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  showTrigger = true,
}: {
  record?: Department;
  onSaved?: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  showTrigger?: boolean;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {showTrigger && (
        <DialogTrigger asChild>
          {record ? (
            <Button size="sm" variant="outline">
              Edit Department
            </Button>
          ) : (
            <Button>
              <Building2 data-icon="inline-start" />
              Create Department
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent className="responsive-workflow-dialog">
        <DialogHeader>
          <DialogTitle>
            {record ? "Edit Department" : "Create Department"}
          </DialogTitle>
          <DialogDescription>Enter the record details.</DialogDescription>
        </DialogHeader>
        <DepartmentForm
          record={record}
          onCancel={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            onSaved?.();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
