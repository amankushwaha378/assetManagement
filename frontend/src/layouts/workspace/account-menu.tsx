import {
  ChevronDown,
  ClipboardList,
  LogOut,
  Package,
  UserRound,
} from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ConfirmSignOut } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { User } from "@/features/auth/session";
import { formatStatus } from "@/lib/record-format";

const roleLabels: Record<string, string> = {
  ADMIN: "Admin",
  ASSET_MANAGER: "Asset Manager",
  MANAGER: "Manager",
  EMPLOYEE: "Employee",
  TECHNICIAN: "Technician",
};

export type SignOut = () => void | Promise<void>;

export function AccountMenu({
  user,
  onSignOut,
  preview,
}: {
  user: User;
  onSignOut: SignOut;
  preview: boolean;
}) {
  const accountTrigger = useRef<HTMLButtonElement>(null);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const initials =
    `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase();
  const name = `${user.firstName} ${user.lastName}`.trim();
  const roles = user.roles
    .map((role) => roleLabels[role] ?? formatStatus(role))
    .join(", ");

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={accountTrigger}
            type="button"
            variant="ghost"
            aria-label={`Account menu for ${name}`}
            className="gap-1.5 px-1"
          >
            <span
              aria-hidden="true"
              className="grid size-7 shrink-0 place-items-center rounded-full border bg-[var(--dash-raised)] text-[11px] font-semibold text-primary"
            >
              {initials || <UserRound data-icon="inline-start" />}
            </span>
            <span className="hidden max-w-32 truncate text-xs xl:inline">
              {name}
            </span>
            <ChevronDown
              aria-hidden="true"
              className="hidden size-3.5 text-muted-foreground xl:block"
            />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-60 max-w-[calc(100vw-1.5rem)]"
          onCloseAutoFocus={(event) => {
            if (confirmingSignOut) event.preventDefault();
          }}
        >
          <DropdownMenuLabel className="grid gap-0.5 p-2">
            <span className="truncate text-sm font-semibold text-foreground">
              {name}
            </span>
            {user.email && (
              <span className="truncate font-normal" title={user.email}>
                {user.email}
              </span>
            )}
            {roles && (
              <span className="font-normal wrap-anywhere">{roles}</span>
            )}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {!preview && (
            <>
              <DropdownMenuGroup>
                <DropdownMenuItem asChild>
                  <Link to="/me">
                    <UserRound aria-hidden="true" />
                    My Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/my/assets">
                    <Package aria-hidden="true" />
                    My Assets
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/my/requests">
                    <ClipboardList aria-hidden="true" />
                    My Requests
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setConfirmingSignOut(true)}
          >
            <LogOut aria-hidden="true" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmSignOut
        onConfirm={onSignOut}
        control={{
          open: confirmingSignOut,
          onOpenChange: setConfirmingSignOut,
        }}
        restoreFocus={() => accountTrigger.current?.focus()}
      />
    </>
  );
}
