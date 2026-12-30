import { useState } from "react";
import type { User } from "@/shared/auth/lib/auth.types";
import type { DirectoryFilters } from "@/features/admin/users/lib/users.types";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useExportSelection } from "@/hooks/use-export-selection";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useTablePageSize } from "@/hooks/use-table-page-size";
import { useUrlFilter } from "@/hooks/use-url-filter";
import { useDirectoryCounts, useDirectoryOptions, useDirectoryUsers } from "@/hooks/useUsers";
import { UsersTable } from "./components/table";
import { UsersToolbar } from "./components/toolbar";

export default function UsersPage({ user }: { user: User }) {
  const [status, setStatus] = useUrlFilter<DirectoryFilters["isActive"]>("isActive", ["", "true", "false"], "");
  const [departmentId, setDepartment] = useState("");
  const [roleId, setRole] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const { pageSize, changePageSize } = useTablePageSize(setPage);
  const { departments, roles } = useDirectoryOptions();
  const counts = useDirectoryCounts();
  const params: DirectoryFilters = {
    sort: sort.value,
    search: search.trim(),
    departmentId,
    roleId,
    isActive: status,
  };
  const members = useDirectoryUsers(params, page, pageSize);
  const loading = members.isPending || members.isPlaceholderData;
  const rows = members.data?.data ?? [];
  const selection = useExportSelection(rows, (row) => row.email, JSON.stringify([user.id, params, page, pageSize]));
  const total = members.data?.meta?.total ?? rows.length;
  const admin = user.roles.includes("ADMIN");
  const hasFilters = Boolean(status || search.trim() || departmentId || roleId || sort.value !== "newest");

  return (
    <div className="grid min-w-0 gap-5">
      <h1 className="sr-only">Users</h1>
      <UsersToolbar
        params={params}
        counts={counts.data}
        departments={departments.data ?? []}
        roles={roles.data ?? []}
        searchInput={searchInput}
        onStatusChange={(next) => {
          setStatus(next);
          setPage(1);
        }}
        onDepartmentChange={(next) => {
          setDepartment(next);
          setPage(1);
        }}
        onRoleChange={(next) => {
          setRole(next);
          setPage(1);
        }}
        hasFilters={hasFilters}
        onReset={() => {
          resetSearch();
          setDepartment("");
          setRole("");
          setStatus("");
          sort.onChange("newest");
        }}
        admin={admin}
        selectedRows={selection.selectedRows}
        total={total}
        exportDisabled={!members.isSuccess || loading}
      />
      <UsersTable
        rows={rows}
        viewerId={user.id}
        admin={admin}
        sortHeaders={{ employee: sort.name, created: sort.date }}
        selection={admin ? selection : undefined}
        page={page}
        pages={members.data?.meta?.totalPages ?? 1}
        total={total}
        pageSize={pageSize}
        onPage={setPage}
        onPageSize={changePageSize}
        loading={loading}
        error={members.error}
        retry={() => void members.refetch()}
      />
    </div>
  );
}
