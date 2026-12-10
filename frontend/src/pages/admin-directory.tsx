import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { LockKeyhole, ShieldCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePanelHeader,
  TableRow,
} from "@/components/ui/table";
import { downloadCsv } from "@/lib/csv";
import { api, errorMessage } from "@/services/api";
import { ResetUserPassword } from "@/pages/reset-user-password";
import type { User } from "@/services/session";
import { formatStatus } from "@/shared/asset-ui";
import { DataTable } from "@/shared/data-table";
import { ConfirmAction, ErrorState } from "@/shared/feedback";
import {
  lookup,
  RecordAction,
  useRecordMutation,
  type ActionField,
} from "@/shared/record-action";
import { UserProfileLink } from "@/shared/user-profile-link";
import { DashStatus } from "@/shared/stitch-status";
import { TablePagination, useTablePageSize } from "@/shared/table-pagination";
import {
  loadRecords,
  nameOf,
  stamp,
  useRecords,
  WorkflowChips,
  WorkflowFilterBar,
  WorkflowFilter,
  ExportCsvButton,
  WorkflowHeader,
  WorkflowSearch,
  type Named,
  type Person,
} from "@/shared/workflow-ui";

export interface DirectoryUser extends Person {
  email: string;
  departmentId: number | null;
  departmentName: string | null;
  isActive: boolean;
  roles: string[];
  createdAt: string;
}

interface Role extends Named {
  description: string | null;
}
interface Permission extends Named {
  description: string | null;
}
interface Policy {
  permissions: Permission[];
  grants: {
    roleId: number;
    permissionId: number;
    dataScope: "ALL" | "TEAM" | "OWN" | "ASSIGNED";
  }[];
}

const labels: Record<string, string> = {
  ADMIN: "Admin",
  ASSET_MANAGER: "Asset Manager",
  MANAGER: "Manager",
  TECHNICIAN: "Technician",
  EMPLOYEE: "Employee",
};
const roleLabel = (name: string) => labels[name] ?? formatStatus(name);
const roleOrder = Object.keys(labels);
const option = ({ id, name }: Named) => ({ value: String(id), label: name });
const userFields: ActionField[] = [
  {
    name: "firstName",
    label: "First Name",
    required: true,
    minLength: 2,
    maxLength: 100,
  },
  {
    name: "lastName",
    label: "Last Name",
    required: true,
    minLength: 2,
    maxLength: 100,
  },
  {
    name: "email",
    label: "Work Email",
    required: true,
    type: "email",
    maxLength: 255,
  },
  {
    ...lookup(
      "departmentId",
      "Primary Department",
      "/departments",
      "name",
      false,
    ),
    emptyOption: { value: "none", label: "No department" },
    encode: (value) => (value === "none" ? null : Number(value)),
  },
];
const userRolesField: ActionField = {
  ...lookup("roleIds", "Assigned Roles", "/roles", (row) =>
    roleLabel(String(row.name)),
  ),
  type: "multiselect",
  encode: (value) => value.split(",").map(Number),
};

export function AccountStatus({ row }: { row: Pick<DirectoryUser, "isActive"> }) {
  return (
    <DashStatus
      label={row.isActive ? "Active" : "Inactive"}
      tone={row.isActive ? "positive" : "neutral"}
    />
  );
}

export function RoleBadges({ roles }: { roles: string[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {roles.length
        ? roles.map((name) => (
            <DashStatus key={name} label={roleLabel(name)} tone="neutral" />
          ))
        : "—"}
    </div>
  );
}

export function AccountActions({
  row,
  roles,
}: {
  row: DirectoryUser;
  roles: Named[];
}) {
  const mutation = useRecordMutation();
  const action = row.isActive ? "Deactivate" : "Activate";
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
          </>
  );
}

export function UsersAdmin({ user }: { user: User }) {
  const [status, setStatus] = useState<"" | "true" | "false">("");
  const [search, setSearch] = useState("");
  const [departmentId, setDepartment] = useState("");
  const [roleId, setRole] = useState("");
  const [page, setPage] = useState(1);
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const departments = useRecords<Named>("/departments");
  const roles = useRecords<Role>("/roles");
  const params = {
    search: search.trim(),
    departmentId,
    roleId,
    isActive: status,
  };
  const members = useQuery({
    queryKey: ["users", "directory", params, page, pageSize],
    queryFn: ({ signal }) =>
      api<DirectoryUser[]>("/users", {
        signal,
        params: { ...params, page, limit: pageSize },
      }),
  });
  const counts = useQuery({
    queryKey: ["users", "directory-counts"],
    queryFn: async ({ signal }) => {
      const [all, active] = await Promise.all([
        api<DirectoryUser[]>("/users", { signal, params: { limit: 1 } }),
        api<DirectoryUser[]>("/users", {
          signal,
          params: { limit: 1, isActive: true },
        }),
      ]);
      return { all: all.meta?.total, active: active.meta?.total };
    },
  });
  const csv = useMutation({
    mutationFn: async (filters: typeof params) => {
      const rows = await loadRecords<DirectoryUser>(
        "/users",
        new AbortController().signal,
        filters,
      );
      return [
        [
          "Employee",
          "Email",
          "Department",
          "Assigned Roles",
          "Status",
          "Created",
        ],
        ...rows.map((row) => [
          nameOf(row),
          row.email,
          row.departmentName ?? "",
          row.roles.map(roleLabel).join(", "),
          row.isActive ? "Active" : "Inactive",
          stamp(row.createdAt),
        ]),
      ];
    },
  });
  const rows = members.data?.data ?? [];
  const total = members.data?.meta?.total ?? rows.length;
  const inactive =
    counts.data?.all !== undefined && counts.data.active !== undefined
      ? counts.data.all - counts.data.active
      : undefined;
  const hasFilters = Boolean(status || search.trim() || departmentId || roleId);
  const admin = user.roles.includes("ADMIN");
  const columns = useMemo<ColumnDef<DirectoryUser>[]>(
    () => [
      {
        id: "employee",
        header: "Employee",
        cell: ({ row: { original: row } }) => (
          <>
            <UserProfileLink person={row} className="text-xs font-medium" />
            <p className="dash-mono">{row.email}</p>
          </>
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
      ...(admin ? [{
        id: "actions",
        header: "Actions",
        cell: ({ row }: { row: { original: DirectoryUser } }) => <ResetUserPassword
          userId={row.original.id} name={nameOf(row.original)} ownAccount={row.original.id === user.id} />,
      }] : []),
    ],
    [admin, user.id],
  );
  function change(setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setPage(1);
    };
  }

  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowHeader
        title="Users"
        description="Find employee profiles, equipment, and account activity."
      >
        {user.roles.includes("ADMIN") && <ExportCsvButton
          pending={csv.isPending}
          disabled={!total}
          onClick={() =>
            csv.mutate(params, {
              onSuccess: (records) => {
                downloadCsv("assetflow-users.csv", records);
                toast.success("CSV exported");
              },
              onError: (error) => toast.error(errorMessage(error)),
            })
          }
        />}
        {user.roles.includes("ADMIN") && <RecordAction
          label="Create User"
          description="Create an account and share its temporary password securely."
          endpoint="/users"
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
              roles.data
                ?.find((role) => role.name === "EMPLOYEE")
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
        />}
      </WorkflowHeader>
      <WorkflowFilterBar
        label="Directory filters"
        chips={
          <WorkflowChips<"" | "true" | "false">
            label="Account status"
            value={status}
            change={(next) => {
              setStatus(next);
              setPage(1);
            }}
            items={[
              { value: "", label: "All", count: counts.data?.all },
              { value: "true", label: "Active", count: counts.data?.active },
              { value: "false", label: "Inactive", count: inactive },
            ]}
          />
        }
      >
        <WorkflowSearch
          label="Search name or email…"
          value={search}
          change={change(setSearch)}
        />
        <WorkflowFilter
          label="Filter by department"
          value={departmentId}
          onChange={change(setDepartment)}
          options={[
            { value: "", label: "Dept: All" },
            ...(departments.data ?? []).map(option),
          ]}
        />
        <WorkflowFilter
          label="Filter by role"
          value={roleId}
          onChange={change(setRole)}
          options={[
            { value: "", label: "Role: All" },
            ...(roles.data ?? []).map((role) => ({
              value: String(role.id),
              label: roleLabel(role.name),
            })),
          ]}
        />
        {hasFilters && (
          <Button
            variant="ghost"
            onClick={() => {
              setSearch("");
              setDepartment("");
              setRole("");
              setStatus("");
              setPage(1);
            }}
          >
            Reset Filters
          </Button>
        )}
      </WorkflowFilterBar>
      <section className="dash-panel overflow-hidden">
        <TablePanelHeader title="Directory Accounts">
          <span className="dash-mono" aria-live="polite">
            {members.isSuccess
              ? `Showing ${rows.length} of ${total} users`
              : members.isPending
                ? "Loading…"
                : "—"}
          </span>
        </TablePanelHeader>
        {members.isError ? (
          <div className="p-4">
            <ErrorState
              message={errorMessage(members.error)}
              retry={() => void members.refetch()}
            />
          </div>
        ) : (
          <DataTable
            caption="Directory Accounts"
            embedded
            columns={columns}
            rows={rows}
            rowId={(row) => String(row.id)}
            page={page}
            pages={members.data?.meta?.totalPages ?? 1}
            total={total}
            onPage={setPage}
            pageSize={pageSize}
            onPageSize={changePageSize}
            loading={members.isPending}
            empty="No users match your filters"
          />
        )}
      </section>
    </div>
  );
}

export function RolesAdmin() {
  const listed = useRecords<Role>("/roles");
  const policy = useQuery({
    queryKey: ["roles", "policy"],
    queryFn: ({ signal }) =>
      api<Policy>("/roles/policy", { signal }).then(({ data }) => data),
  });
  const [roleName, setRoleName] = useState("ADMIN");
  const [permissionPage, setPermissionPage] = useState(1);
  const { pageSize, changePageSize } = useTablePageSize(setPermissionPage);
  const roles = [...(listed.data ?? [])].sort((a, b) => {
    const first = roleOrder.indexOf(a.name);
    const second = roleOrder.indexOf(b.name);
    return (
      (first === -1 ? roleOrder.length : first) -
        (second === -1 ? roleOrder.length : second) ||
      a.name.localeCompare(b.name)
    );
  });
  const role = roles.find((entry) => entry.name === roleName) ?? roles[0];
  const isAdmin = role?.name === "ADMIN";
  const members = useRecords<DirectoryUser>(
    "/users",
    Boolean(role),
    role ? { roleId: String(role.id) } : undefined,
  );
  const grants = new Map(
    (policy.data?.grants ?? [])
      .filter((grant) => grant.roleId === role?.id)
      .map((grant) => [grant.permissionId, grant.dataScope]),
  );
  const matrix = (policy.data?.permissions ?? []).map((permission) => ({
    ...permission,
    scope: isAdmin ? "ALL" : grants.get(permission.id),
  }));
  const assigned = members.data ?? [];
  const visibleMatrix =
    isAdmin && matrix.length === 0
      ? [
          {
            id: -1,
            name: "Administrator access",
            description: "Built-in access to protected application routes.",
            scope: "ALL",
          },
        ]
      : matrix;
  const permissionPages = Math.max(1, Math.ceil(visibleMatrix.length / pageSize));
  const currentPermissionPage = Math.min(permissionPage, permissionPages);
  const pagePermissions = visibleMatrix.slice((currentPermissionPage - 1) * pageSize, currentPermissionPage * pageSize);

  return (
    <div className="grid min-w-0 gap-5">
      <WorkflowHeader
        title="Roles & Permissions"
        description="Inspect the permission scopes and accounts assigned to each role."
      >
        <ExportCsvButton
          disabled={!role || !visibleMatrix.length}
          onClick={() => {
            downloadCsv("assetflow-role-permissions.csv", [
              ["Role", "Permission", "Description", "Data Scope", "Granted"],
              ...visibleMatrix.map((permission) => [
                roleLabel(role.name),
                permission.name,
                permission.description ?? "",
                permission.scope ?? "",
                permission.scope ? "Yes" : "No",
              ]),
            ]);
            toast.success("CSV exported");
          }}
        />
      </WorkflowHeader>
      {listed.isError && (
        <ErrorState
          message={errorMessage(listed.error)}
          retry={() => void listed.refetch()}
        />
      )}
      <section
        className="dash-panel dash-filter-bar"
        aria-label="Role selection"
      >
        <WorkflowChips
          label="Select role"
          value={role?.name ?? ""}
          change={(name) => {
            setRoleName(name);
            setPermissionPage(1);
          }}
          items={roles.map(({ name }) => ({
            value: name,
            label: roleLabel(name),
          }))}
        />
        {isAdmin && (
          <p className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
            <LockKeyhole className="size-4" aria-hidden="true" />
            Built-in administrator access
          </p>
        )}
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <section className="dash-panel overflow-hidden">
          <TablePanelHeader title={role ? `${roleLabel(role.name)} Permission Matrix` : "Permission Matrix"}
            description={role?.description}>
            <ShieldCheck
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </TablePanelHeader>
          {policy.isError ? (
            <div className="p-4">
              <ErrorState
                message={errorMessage(policy.error)}
                retry={() => void policy.refetch()}
              />
            </div>
          ) : (
            <Table aria-label="Permission matrix" scrollLabel="Permission rows"
              scrollKey={`${role?.id}:${currentPermissionPage}:${pageSize}`}>
              <TableHeader>
                <TableRow>
                  {["Permission", "Data Scope", "Status"].map((label) => (
                    <TableHead key={label} scope="col">
                      {label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagePermissions.map((permission) => (
                  <TableRow key={permission.id}>
                    <TableCell className="whitespace-normal">
                      <p className="text-xs font-medium">{permission.name}</p>
                      {permission.description && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {permission.description}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="dash-mono">
                      {permission.scope ?? "—"}
                    </TableCell>
                    <TableCell>
                      <DashStatus
                        label={permission.scope ? "Granted" : "Not granted"}
                        tone={permission.scope ? "positive" : "neutral"}
                      />
                    </TableCell>
                  </TableRow>
                ))}
                {!visibleMatrix.length && (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="p-5 text-center text-xs text-muted-foreground"
                    >
                      {listed.isPending || policy.isPending
                        ? "Loading permissions…"
                        : "No permission grants are configured for this role."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
          {!policy.isError && <TablePagination label="Permission matrix" page={currentPermissionPage} pages={permissionPages}
            onPage={setPermissionPage} pageSize={pageSize} onPageSize={changePageSize}
            summary={`${visibleMatrix.length} permissions`} disabled={listed.isPending || policy.isPending} />}
        </section>
        <section className="dash-panel overflow-hidden">
          <header className="dash-panel-header">
            <h2 className="dash-title">Assigned Users</h2>
            <span className="dash-mono">
              {members.isSuccess ? assigned.length : "—"}
            </span>
          </header>
          {members.isError ? (
            <div className="p-3">
              <ErrorState
                message={errorMessage(members.error)}
                retry={() => void members.refetch()}
              />
            </div>
          ) : (
            <ul className="max-h-96 divide-y overflow-y-auto">
              {assigned.map((member) => (
                <li key={member.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <UserProfileLink person={member} className="block truncate text-xs font-medium" />
                    <span className="block truncate text-xs text-muted-foreground">
                      {member.departmentName ?? member.email}
                    </span>
                  </span>
                  <AccountStatus row={member} />
                </li>
              ))}
              {!assigned.length && (
                <li className="p-4 text-xs text-muted-foreground">
                  {role && members.isPending
                    ? "Loading users…"
                    : "No users assigned."}
                </li>
              )}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
