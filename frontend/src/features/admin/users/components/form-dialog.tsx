import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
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
import { Skeleton } from "@/components/ui/skeleton";
import { useCreateUser, useDirectoryOptions } from "@/hooks/useUsers";
import { errorMessage } from "@/lib/api";
import { roleLabel } from "@/lib/record-format";
import { TemporaryPasswordInput } from "@/shared/password-input";
import { createUserSchema, type CreateUserFormValues } from "../lib/schema";

function CreateUserForm({
  departments,
  roles,
  onCancel,
  onCreated,
  onPendingChange,
}: {
  departments: { id: number; name: string }[];
  roles: { id: number; name: string }[];
  onCancel: () => void;
  onCreated: (password: string) => void;
  onPendingChange: (pending: boolean) => void;
}) {
  const createUser = useCreateUser();
  const form = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      departmentId: "",
      password: "",
      roleIds: roles.find(({ name }) => name === "EMPLOYEE")?.id.toString() ?? "",
    },
  });
  const pending = form.formState.isSubmitting;

  async function handleSubmit(values: CreateUserFormValues) {
    const { departmentId, roleIds, ...account } = values;
    form.clearErrors("root");
    onPendingChange(true);
    try {
      const result = await createUser({
        ...account,
        departmentId: departmentId === "" ? undefined : departmentId === "none" ? null : Number(departmentId),
        roleIds: roleIds.split(",").map(Number),
      });
      toast.success(result.message ?? "User created");
      onCreated(values.password);
    } catch (error) {
      form.setError("root", { message: errorMessage(error) });
    } finally {
      onPendingChange(false);
    }
  }

  return (
    <DialogForm noValidate className="grid gap-4" onSubmit={form.handleSubmit(handleSubmit)}>
      <FormField control={form.control} name="firstName" label="First Name" required disabled={pending} />
      <FormField control={form.control} name="lastName" label="Last Name" required disabled={pending} />
      <FormField control={form.control} name="email" label="Work Email" type="email" required disabled={pending} />
      <FormField
        control={form.control}
        name="departmentId"
        label="Primary Department"
        type="select"
        options={[
          { value: "none", label: "No department" },
          ...departments.map(({ id, name }) => ({ value: String(id), label: name })),
        ]}
        resetValue="none"
        wrapSelectLabel
        disabled={pending}
      />
      <Controller
        control={form.control}
        name="password"
        render={({ field, fieldState }) => (
          <TemporaryPasswordInput
            {...field}
            onGenerate={field.onChange}
            error={fieldState.error?.message}
            required
            disabled={pending}
          />
        )}
      />
      <FormField
        control={form.control}
        name="roleIds"
        label="Assigned Roles"
        type="multiselect"
        options={roles.map(({ id, name }) => ({ value: String(id), label: roleLabel(name) }))}
        required
        disabled={pending}
      />
      {form.formState.errors.root?.message && (
        <ErrorState message={form.formState.errors.root.message} />
      )}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>Cancel</Button>
        <SubmitButton pending={pending}>Save User</SubmitButton>
      </DialogFooter>
    </DialogForm>
  );
}

function CreateUserDialogBody({ onClose, onPendingChange }: {
  onClose: () => void;
  onPendingChange: (pending: boolean) => void;
}) {
  const { departments, roles } = useDirectoryOptions();
  const [password, setPassword] = useState<string>();

  if (password) {
    return (
      <div className="grid gap-4">
        <p className="text-sm text-muted-foreground">
          Share this temporary password securely. It is available until you close this dialog.
        </p>
        <TemporaryPasswordInput value={password} />
        <DialogFooter><Button onClick={onClose}>Done</Button></DialogFooter>
      </div>
    );
  }

  const failed = departments.isError ? departments : roles.isError ? roles : null;
  if (failed) {
    return <ErrorState message={errorMessage(failed.error)} retry={() => void failed.refetch()} />;
  }
  if (!departments.data || !roles.data) {
    return <Skeleton className="h-48" aria-label="Loading departments and roles" />;
  }

  return (
    <CreateUserForm
      departments={departments.data}
      roles={roles.data}
      onCancel={onClose}
      onCreated={setPassword}
      onPendingChange={onPendingChange}
    />
  );
}

export function CreateUserDialog() {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) setOpen(next); }}>
      <DialogTrigger asChild>
        <Button><UserPlus data-icon="inline-start" />Create User</Button>
      </DialogTrigger>
      <DialogContent className="responsive-workflow-dialog" showCloseButton={!pending}>
        <DialogHeader>
          <DialogTitle>Create User</DialogTitle>
          <DialogDescription>Create an account and share its temporary password securely.</DialogDescription>
        </DialogHeader>
        {open && (
          <CreateUserDialogBody onClose={() => setOpen(false)} onPendingChange={setPending} />
        )}
      </DialogContent>
    </Dialog>
  );
}
