import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
import { ExportSelectionCell, ExportSelectionHeader, useExportSelection } from "@/components/data-table/export-selection";
import { TablePagination, useTablePageSize } from "@/components/data-table/table-pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePanelHeader,
  TableRow,
} from "@/components/ui/table";
import { AccountStatus, roleLabel, roleOrder } from "@/features/accounts/components/account-display";
import type { DirectoryUser } from "@/features/users/api/users";
import { errorMessage } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { AdministrationActions } from "@/shared/administration-layout";
import { UserProfileLink } from "@/shared/user-profile-link";
import { ExportCsvButton, useRecords, WorkflowChips, type Named } from "@/shared/workflow-ui";
import { rolePolicyQuery } from "../api/roles";

interface Role extends Named {
  description: string | null;
}

export function RolesAdmin() {
  const listed = useRecords<Role>("/roles");
  const policy = useQuery(rolePolicyQuery);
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
  const visibleMatrix = (role ? policy.data?.capabilities?.[role.id] ?? [] : [])
    .map((permission) => ({ ...permission, id: permission.name }));
  const selection = useExportSelection(visibleMatrix, (permission) => permission.name, String(role?.id ?? ""));
  const assigned = members.data ?? [];
  const permissionPages = Math.max(1, Math.ceil(visibleMatrix.length / pageSize));
  const currentPermissionPage = Math.min(permissionPage, permissionPages);
  const pagePermissions = visibleMatrix.slice((currentPermissionPage - 1) * pageSize, currentPermissionPage * pageSize);

  return (
    <div className="grid min-w-0 gap-5">
      <AdministrationActions title="Roles & Permissions">
        <ExportCsvButton
          disabled={!role || !policy.isSuccess}
          selectedCount={selection.selectedRows.length}
          totalCount={visibleMatrix.length}
          onExport={(scope) => {
            const exported = scope === "all" ? visibleMatrix : selection.selectedRows;
            downloadCsv("assetflow-role-permissions.csv", [
              ["Role", "Permission", "Description", "Data Scope", "Granted"],
              ...exported.map((permission) => [
                roleLabel(role.name),
                permission.name,
                permission.description,
                permission.scope,
                "Yes",
              ]),
            ]);
            toast.success("CSV exported");
          }}
        />
      </AdministrationActions>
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
                  <ExportSelectionHeader rows={pagePermissions} selection={selection} disabled={policy.isPending} />
                  {["Permission", "Data Scope"].map((label) => (
                    <TableHead key={label} scope="col">
                      {label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagePermissions.map((permission) => (
                  <TableRow key={permission.id} data-state={selection.isSelected(permission) ? "selected" : undefined}>
                    <ExportSelectionCell row={permission} selection={selection} />
                    <TableCell className="whitespace-normal">
                      <p className="text-xs font-medium">{permission.name}</p>
                      {permission.description && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {permission.description}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="dash-mono">
                      {permission.scope}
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
                        : "No permissions are available for this role."}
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
