import { useRecordSort } from "@/components/data-table/record-sort";
import { useUrlFilter } from "@/lib/use-url-filter";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { LockKeyhole, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/feedback";
import { DataTable } from "@/components/data-table/data-table";
import { useExportSelection } from "@/components/data-table/export-selection";
import { useTablePageSize } from "@/components/data-table/table-pagination";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AccountStatus,
  RoleBadges,
  roleLabel,
} from "@/features/accounts/components/account-display";
import type { User } from "@/features/auth/session";
import { downloadCsv } from "@/lib/csv";
import { errorMessage } from "@/lib/api";
import { RecordAction } from "@/shared/record-action";
import { DetailLink } from "@/shared/detail-navigation";
import {
  ResetFiltersButton,
  ExportCsvButton,
  useRecords,
  WorkflowChips,
  WorkflowFilter,
  WorkflowFilterBar,
  WorkflowSearch,
  type Named,
} from "@/shared/workflow-ui";
import {
  directoryCountsQuery,
  directoryUsersQuery,
  loadDirectoryUsers,
  type DirectoryUser,
} from "../api/users";
import { ResetUserPassword } from "../components/reset-user-password";
import { userFields, userRolesField } from "../user-fields";
import { nameOf, stamp } from "@/lib/record-format";

const option = ({ id, name }: Named) => ({ value: String(id), label: name });
const columnPriorities = {
  department: "medium",
  roles: "wide",
  created: "wide",
} as const;
const userDetailsHref = ({ id }: DirectoryUser) => `/admin/users/${id}`;

export function UsersAdmin({ user }: { user: User }) {
  const [status, setStatus] = useUrlFilter(
    "isActive",
    ["", "true", "false"],
    "",
  );
  const [departmentId, setDepartment] = useState("");
  const [roleId, setRole] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const departments = useRecords<Named>("/departments");
  const roles = useRecords<Named>("/roles");
  const params = {
    sort: sort.value,
    search: search.trim(),
    departmentId,
    roleId,
    isActive: status,
  };
  const members = useQuery(directoryUsersQuery(params, page, pageSize));
  const counts = useQuery(directoryCountsQuery);
  const loading = members.isPending || members.isPlaceholderData;
  const rows = members.data?.data ?? [];
  const selection = useExportSelection(
    rows,
    (row) => row.email,
    JSON.stringify([user.id, params, page, pageSize]),
  );
  const total = members.data?.meta?.total ?? rows.length;
  const inactive =
    counts.data?.all !== undefined && counts.data.active !== undefined
      ? counts.data.all - counts.data.active
      : undefined;
  const hasFilters = Boolean(
    status ||
    search.trim() ||
    departmentId ||
    roleId ||
    sort.value !== "newest",
  );
  const admin = user.roles.includes("ADMIN");
  const columns = useMemo<ColumnDef<DirectoryUser>[]>(
    () => [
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
                    ownAccount={row.id === user.id}
                  />
                ),
            },
          ] satisfies ColumnDef<DirectoryUser>[])
        : []),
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
      <h1 className="sr-only">Users</h1>
      <WorkflowFilterBar
        label="Directory filters"
        responsive
        chips={
          <WorkflowChips<"" | "true" | "false">
            segmented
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
        actions={
          <>
            {admin && (
              <ExportCsvButton
                disabled={!members.isSuccess || loading}
                selectedCount={selection.selectedRows.length}
                totalCount={total}
                onExport={async (scope) => {
                  const exported =
                    scope === "all"
                      ? await loadDirectoryUsers(params)
                      : selection.selectedRows;
                  if (!exported.length) {
                    toast.info("No matching users to export");
                    return;
                  }
                  downloadCsv("assetflow-users.csv", [
                    [
                      "Employee",
                      "Email",
                      "Department",
                      "Assigned Roles",
                      "Status",
                      "Created",
                    ],
                    ...exported.map((row) => [
                      nameOf(row),
                      row.email,
                      row.departmentName ?? "",
                      row.roles.map(roleLabel).join(", "),
                      row.isActive ? "Active" : "Inactive",
                      stamp(row.createdAt),
                    ]),
                  ]);
                  toast.success("CSV exported");
                }}
              />
            )}
            {user.roles.includes("ADMIN") && (
              <RecordAction
                responsive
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
              />
            )}
          </>
        }
        search={
          <WorkflowSearch label="Search name or email…" {...searchInput} />
        }
      >
        <WorkflowFilter
          label="Filter by department"
          fieldLabel="Department"
          value={departmentId}
          onChange={change(setDepartment)}
          options={[
            { value: "", label: "All" },
            ...(departments.data ?? []).map(option),
          ]}
        />
        <WorkflowFilter
          label="Filter by role"
          fieldLabel="Role"
          value={roleId}
          onChange={change(setRole)}
          options={[
            { value: "", label: "All" },
            ...(roles.data ?? []).map((role) => ({
              value: String(role.id),
              label: roleLabel(role.name),
            })),
          ]}
        />
        <ResetFiltersButton
          disabled={!hasFilters}
          onReset={() => {
            resetSearch();
            setDepartment("");
            setRole("");
            setStatus("");
            sort.onChange("newest");
          }}
        />
      </WorkflowFilterBar>
      <section className="dash-panel overflow-hidden">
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
            sortHeaders={{ employee: sort.name, created: sort.date }}
            embedded
            responsive
            columnPriorities={columnPriorities}
            columns={columns}
            rows={rows}
            selection={admin ? selection : undefined}
            rowId={(row) => String(row.id)}
            rowHref={userDetailsHref}
            page={page}
            pages={members.data?.meta?.totalPages ?? 1}
            total={total}
            onPage={setPage}
            pageSize={pageSize}
            onPageSize={changePageSize}
            loading={loading}
            empty="No users match your filters"
          />
        )}
      </section>
    </div>
  );
}
