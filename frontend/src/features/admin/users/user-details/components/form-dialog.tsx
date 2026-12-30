import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { ErrorState } from "@/components/common/feedback";
import { DialogForm } from "@/components/forms/dialog-form";
import { FormField, SubmitButton } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { DirectoryUser } from "@/features/admin/users/lib/users.types";
import { useDepartments } from "@/hooks/use-departments";
import { useUpdateUser, useUpdateUserRoles } from "@/hooks/useUsers";
import { errorMessage } from "@/lib/api";
import { roleLabel } from "@/lib/record-format";
import { createUserSchema } from "../../lib/schema";

const profileSchema = createUserSchema.pick({ firstName: true, lastName: true, email: true, departmentId: true });
const rolesSchema = createUserSchema.pick({ roleIds: true });

export function EditProfileDialog({ row, onClose, onCloseAutoFocus }: {
  row: DirectoryUser;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const update = useUpdateUser(row.id);
  const departments = useDepartments();
  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      departmentId: String(row.departmentId ?? "none"),
    },
  });
  const pending = form.formState.isSubmitting;

  async function save({ departmentId, ...profile }: z.infer<typeof profileSchema>) {
    form.clearErrors("root");
    try {
      await update.mutateAsync({
        ...profile,
        departmentId: departmentId === "none" ? null : departmentId ? Number(departmentId) : undefined,
      });
      toast.success("User profile updated");
      onClose();
    } catch (error) {
      form.setError("root", { message: errorMessage(error) });
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} showCloseButton={!pending}>
        <DialogHeader>
          <DialogTitle>Edit Profile</DialogTitle>
          <DialogDescription>Update the user’s profile information.</DialogDescription>
        </DialogHeader>
        <DialogForm noValidate className="grid gap-4" onSubmit={form.handleSubmit(save)}>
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
              ...(departments.data ?? []).map(({ id, name }) => ({ value: String(id), label: name })),
            ]}
            resetValue="none"
            disabled={pending || !departments.isSuccess}
          />
          {departments.isError && (
            <ErrorState message={errorMessage(departments.error)} retry={() => void departments.refetch()} />
          )}
          {form.formState.errors.root?.message && <ErrorState message={form.formState.errors.root.message} />}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
            <SubmitButton pending={pending}>Save User</SubmitButton>
          </DialogFooter>
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}

export function ManageRolesDialog({ row, roles, onClose, onCloseAutoFocus }: {
  row: DirectoryUser;
  roles: { id: number; name: string }[];
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const update = useUpdateUserRoles(row.id);
  const form = useForm<z.infer<typeof rolesSchema>>({
    resolver: zodResolver(rolesSchema),
    defaultValues: {
      roleIds: roles.filter(({ name }) => row.roles.includes(name)).map(({ id }) => id).join(","),
    },
  });
  const pending = form.formState.isSubmitting;

  async function save({ roleIds }: z.infer<typeof rolesSchema>) {
    form.clearErrors("root");
    try {
      await update.mutateAsync(roleIds.split(",").map(Number));
      toast.success("User roles updated");
      onClose();
    } catch (error) {
      form.setError("root", { message: errorMessage(error) });
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose(); }}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} showCloseButton={!pending}>
        <DialogHeader>
          <DialogTitle>Manage Roles</DialogTitle>
          <DialogDescription>Choose the roles assigned to this user.</DialogDescription>
        </DialogHeader>
        <DialogForm noValidate className="grid gap-4" onSubmit={form.handleSubmit(save)}>
          <FormField
            control={form.control}
            name="roleIds"
            label="Assigned Roles"
            type="multiselect"
            options={roles.map(({ id, name }) => ({ value: String(id), label: roleLabel(name) }))}
            required
            disabled={pending}
          />
          {form.formState.errors.root?.message && <ErrorState message={form.formState.errors.root.message} />}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
            <SubmitButton pending={pending}>Save Roles</SubmitButton>
          </DialogFooter>
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}
