import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RecordAction } from "@/shared/record-action";
import type { Named } from "@/shared/workflow-ui";
import { useCreateUser } from "../hooks/useUsers";
import { userFields, userProfileInput, userRolesField } from "../lib/user-fields";

export function CreateUser({ roles }: { roles: Named[] }) {
  const saveUser = useCreateUser();
  return (
    <RecordAction
      responsive
      label="Create User"
      description="Create an account and share its temporary password securely."
      save={(fields) => saveUser({
        ...userProfileInput(fields),
        password: fields.password as string,
        roleIds: fields.roleIds as number[],
      })}
      fields={[
        ...userFields,
        {
          name: "password",
          label: "Temporary password",
          type: "temporary-password",
          required: true,
          minLength: 6,
        },
        userRolesField,
      ]}
      initial={{
        roleIds:
          roles.find((role) => role.name === "EMPLOYEE")
            ?.id.toString() ?? "",
      }}
      submitLabel="Save User"
      cancelButton
      trigger={
        <Button>
          <UserPlus data-icon="inline-start" />
          Create User
        </Button>
      }
    />
  );
}
