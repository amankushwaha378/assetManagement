import { toast } from "sonner";
import { ConfirmAction } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { nameOf } from "@/lib/record-format";
import { RecordAction, useRecordMutation } from "@/shared/record-action";
import type { Named } from "@/shared/workflow-ui";
import type { DirectoryUser } from "../api/users";
import { userFields, userRolesField } from "../user-fields";

export function AccountActions({
  row,
  roles,
}: {
  row: DirectoryUser;
  roles: Named[];
}) {
  const mutation = useRecordMutation();
  const action = row.isActive ? "Deactivate" : "Activate";
  const canChangeStatus = !row.isActive || !row.roles.includes("ADMIN");
  return (
    <>
      <RecordAction
        compact
        label="Edit Profile"
        endpoint={`/users/${row.id}`}
        method="PUT"
        fields={userFields}
        initial={{
          firstName: row.firstName,
          lastName: row.lastName,
          email: row.email,
          departmentId: String(row.departmentId ?? "none"),
        }}
        submitLabel="Save User"
        successMessage="User profile updated"
        cancelButton
      />
      {!!roles.length && (
        <RecordAction
          compact
          label="Manage Roles"
          endpoint={`/users/${row.id}/roles`}
          method="PUT"
          fields={[userRolesField]}
          initial={{
            roleIds: roles
              .filter((role) => row.roles.includes(role.name))
              .map(({ id }) => id)
              .join(","),
          }}
          submitLabel="Save Roles"
          successMessage="User roles updated"
          cancelButton
        />
      )}
      {canChangeStatus && (
        <ConfirmAction
          title={`${action} ${nameOf(row)}?`}
          description={
            row.isActive
              ? "The user will lose sign-in access. Assignment and approval history will be preserved."
              : "The user will regain sign-in access with their assigned roles."
          }
          confirmLabel={action}
          destructive={row.isActive}
          trigger={
            <Button
              size="sm"
              variant="outline"
              disabled={mutation.isPending}
            >
              {action}
            </Button>
          }
          onConfirm={async () => {
            await mutation.mutateAsync({
              endpoint: `/users/${row.id}`,
              method: "PUT",
              body: { isActive: !row.isActive },
            });
            toast.success(`${nameOf(row)}’s account ${row.isActive ? "deactivated" : "activated"}`);
          }}
        />
      )}
    </>
  );
}
