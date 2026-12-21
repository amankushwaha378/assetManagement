import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LockKeyhole } from "lucide-react";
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
  TableRow,
} from "@/components/ui/table";
import { AccountStatus, roleLabel, roleOrder } from "@/features/accounts/components/account-display";
import type { DirectoryUser } from "@/features/users/api/users";
import { errorMessage } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { DirectoryUserDetails } from "@/features/users/components/directory-user-details";
import { nameOf } from "@/lib/record-format";
import { RowDetailButton, useRowDetails } from "@/shared/row-action";
import { ExportCsvButton, useRecords, WorkflowChips, WorkflowFilterBar, type Named } from "@/shared/workflow-ui";
import { rolePolicyQuery } from "../api/roles";

interface Role extends Named {
  description: string | null;
}

export function RolesAdmin() {
  const listed = useRecords<Role>("/roles");
  const policy = useQuery(rolePolicyQuery);
  const [roleName, setRoleName] = useState("ADMIN");
  const [permissionPage, setPermissionPage] = useState(1);
  const details = useRowDetails();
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
    <div className="@container/roles grid min-w-0 gap-5">
      <h1 className="sr-only">Roles &amp; Permissions</h1>
      {listed.isError && (
        <ErrorState
          message={errorMessage(listed.error)}
          retry={() => void listed.refetch()}
        />
      )}
      <WorkflowFilterBar responsive label="Role selection"
        chips={<div className="flex min-w-0 flex-wrap items-center gap-2">
          <WorkflowChips segmented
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
            <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <LockKeyhole className="size-4 shrink-0" aria-hidden="true" />
              Built-in administrator access
            </p>
          )}
        </div>}
        actions={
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
        }
      />
      <div className="grid min-w-0 items-start gap-4 @min-[56rem]/roles:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="dash-panel min-w-0 overflow-hidden [--table-min-height:14rem]">
          {role?.description && <p className="border-b px-3 py-2 text-xs text-muted-foreground">{role.description}</p>}
          {policy.isError ? (
            <div className="p-4">
              <ErrorState
                message={errorMessage(policy.error)}
                retry={() => void policy.refetch()}
              />
            </div>
          ) : (
            <Table aria-label="Permission matrix" scrollLabel="Permission rows" responsive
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
                    <TableCell className="dash-mono w-px">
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
            onPage={setPermissionPage} pageSize={pageSize} onPageSize={changePageSize} compact
            summary={`${visibleMatrix.length} permissions`} disabled={listed.isPending || policy.isPending} />}
        </section>
        <section className="dash-panel min-w-0 overflow-hidden">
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
                    <span className="block wrap-anywhere text-xs font-medium">{nameOf(member)}</span>
                    <span className="block wrap-anywhere text-xs text-muted-foreground">
                      {member.departmentName ?? member.email}
                    </span>
                  </span>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <AccountStatus row={member} />
                    <RowDetailButton className="text-xs" aria-label={`Details for ${nameOf(member)}`}
                      onClick={(event) => details.open(event, member.id)}>Details</RowDetailButton>
                  </div>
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
      <DirectoryUserDetails member={assigned.find((row) => row.id === details.id)} close={details.close} restoreFocus={details.restoreFocus} />
    </div>
  );
}
