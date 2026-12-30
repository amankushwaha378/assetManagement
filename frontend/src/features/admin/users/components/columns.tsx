import type { ColumnDef } from "@tanstack/react-table";
import { LockKeyhole } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AccountStatus, RoleBadges } from "@/shared/account-display";
import { nameOf, stamp } from "@/lib/record-format";
import { DetailLink } from "@/shared/detail-navigation";
import type { DirectoryUser } from "@/features/admin/users/lib/users.types";
import { ResetUserPassword } from "@/features/admin/users/components/reset-user-password";

export const userDetailsHref = ({ id }: DirectoryUser) => `/admin/users/${id}`;

export function directoryColumns(admin: boolean, viewerId: number): ColumnDef<DirectoryUser>[] {
  return [
      {
        id: "employee",
        header: "Employee",
        cell: ({ row: { original: row } }) => (
          <div className="grid min-w-0 gap-0.5">
            <DetailLink
              to={userDetailsHref(row)}
              className="rounded-sm text-xs font-medium wrap-anywhere focus-visible:outline-2 focus-visible:outline-ring"
            >
              {nameOf(row)}
            </DetailLink>
            <p className="dash-mono wrap-anywhere">{row.email}</p>
            <div className="@min-[60rem]/responsive-table:hidden">
              <RoleBadges roles={row.roles} />
            </div>
          </div>
        ),
      },
      {
        id: "department",
        header: "Department",
        cell: ({ row }) => (
          <span className="text-xs">{row.original.departmentName ?? "—"}</span>
        ),
      },
      {
        id: "roles",
        header: "Assigned Roles",
        cell: ({ row }) => <RoleBadges roles={row.original.roles} />,
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <AccountStatus row={row.original} />,
      },
      {
        id: "created",
        header: "Created Date",
        cell: ({ row }) => (
          <time className="dash-mono" dateTime={row.original.createdAt}>
            {stamp(row.original.createdAt)}
          </time>
        ),
      },
      ...(admin
        ? ([
            {
              id: "actions",
              header: "Actions",
              cell: ({ row: { original: row } }) =>
                row.isSuperAdmin ? (
                  <Badge variant="neutral">
                    <LockKeyhole aria-hidden="true" /> Super Admin locked
                  </Badge>
                ) : (
                  <ResetUserPassword
                    compact
                    userId={row.id}
                    name={nameOf(row)}
                    ownAccount={row.id === viewerId}
                  />
                ),
            },
          ] satisfies ColumnDef<DirectoryUser>[])
        : []),
  ];
}
