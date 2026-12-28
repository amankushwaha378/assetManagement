import {
  KeyRound,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Shield,
  UserCheck,
  UserX,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmAction } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { nameOf } from "@/lib/record-format";
import { RecordAction } from "@/shared/record-action";
import type { Named } from "@/shared/workflow-ui";
import type { DirectoryUser } from "../lib/users.types";
import { userFields, userProfileInput, userRolesField } from "../lib/user-fields";
import { useUpdateUser, useUpdateUserRoles } from "../hooks/useUsers";
import { ResetUserPassword } from "./reset-user-password";

type AccountAction = "edit" | "roles" | "reset" | "activate" | "deactivate";

export function AccountActions({
  row,
  roles,
  ownAccount,
  retryRoles,
}: {
  row: DirectoryUser;
  roles: Named[];
  ownAccount: boolean;
  retryRoles?: () => void;
}) {
  const [action, setAction] = useState<AccountAction | null>(null);
  const optionsButton = useRef<HTMLButtonElement>(null);
  const update = useUpdateUser(row.id);
  const updateRoles = useUpdateUserRoles(row.id);
  const canChangeStatus = !row.isActive || !row.roles.includes("ADMIN");
  const deactivating = action === "deactivate";
  const statusLabel = deactivating ? "Deactivate" : "Activate";
  const restoreFocus = () => optionsButton.current?.focus();
  const control = {
    open: true,
    onOpenChange: (open: boolean) => {
      if (!open) setAction(null);
    },
  };
  const dialog = {
    trigger: null,
    control,
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      restoreFocus();
    },
  };
  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            ref={optionsButton}
            variant="outline"
            size="icon"
            className="pointer-coarse:size-11"
            aria-label="More user actions"
            title="More user actions"
          >
            <MoreHorizontal aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="min-w-48"
          onCloseAutoFocus={(event) => {
            if (action) event.preventDefault();
          }}
        >
          <DropdownMenuItem onSelect={() => setAction("edit")}>
            <Pencil />
            Edit Profile
          </DropdownMenuItem>
          {roles.length > 0 && (
            <DropdownMenuItem onSelect={() => setAction("roles")}>
              <Shield />
              Manage Roles
            </DropdownMenuItem>
          )}
          {retryRoles && (
            <DropdownMenuItem onSelect={retryRoles}>
              <RefreshCw />
              Retry loading roles
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setAction("reset")}>
            <KeyRound />
            Reset Password
          </DropdownMenuItem>
          {canChangeStatus && (
            <>
              <DropdownMenuSeparator />
              {row.isActive ? (
                <DropdownMenuItem onSelect={() => setAction("deactivate")}>
                  <UserX />
                  Deactivate
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onSelect={() => setAction("activate")}>
                  <UserCheck />
                  Activate
                </DropdownMenuItem>
              )}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {action === "edit" && (
        <RecordAction
          {...dialog}
          label="Edit Profile"
          save={(fields) => update.mutateAsync(userProfileInput(fields))}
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
      )}
      {action === "roles" && (
        <RecordAction
          {...dialog}
          label="Manage Roles"
          save={({ roleIds }) => updateRoles.mutateAsync(roleIds as number[])}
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
      {action === "reset" && (
        <ResetUserPassword
          userId={row.id}
          name={nameOf(row)}
          ownAccount={ownAccount}
          control={control}
          onCloseAutoFocus={dialog.onCloseAutoFocus}
        />
      )}
      {(action === "activate" || action === "deactivate") && (
        <ConfirmAction
          control={control}
          restoreFocus={restoreFocus}
          title={`${statusLabel} ${nameOf(row)}?`}
          description={
            deactivating
              ? "The user will lose sign-in access. Assignment and approval history will be preserved."
              : "The user will regain sign-in access with their assigned roles."
          }
          confirmLabel={statusLabel}
          variant={deactivating ? "destructive" : "default"}
          onConfirm={async () => {
            await update.mutateAsync({ isActive: !deactivating });
            toast.success(
              `${nameOf(row)}'s account ${deactivating ? "deactivated" : "activated"}`,
            );
          }}
        />
      )}
    </>
  );
}
