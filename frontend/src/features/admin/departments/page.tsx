import { useCallback, useRef, useState, type MouseEvent } from "react";
import { toast } from "sonner";
import { ConfirmAction } from "@/components/common/feedback";
import { sortRecords } from "@/components/data-table/record-sort";
import { useDeleteDepartment, useDepartments } from "@/hooks/use-departments";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useExportSelection } from "@/hooks/use-export-selection";
import { useRecordSort } from "@/hooks/use-record-sort";
import { nameOf, stamp } from "@/lib/record-format";
import type { Department } from "./lib/types";
import { DepartmentFormDialog } from "./components/form-dialog";
import { DepartmentSheet } from "./components/sheet/page";
import { DepartmentsTable } from "./components/table";
import { DepartmentsToolbar } from "./components/toolbar";

function matchesDepartment(department: Department, search: string) {
  const query = search.trim().toLowerCase();
  if (!query) return true;
  return [
    department.name,
    department.description ?? "",
    nameOf(department.manager),
    String(department.memberCount),
    stamp(department.createdAt),
  ].some((value) => value.toLowerCase().includes(query));
}

export default function DepartmentsPage() {
  const departments = useDepartments();
  const remove = useDeleteDepartment();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editingDepartment, setEditingDepartment] =
    useState<Department | null>(null);
  const [deletingDepartment, setDeletingDepartment] =
    useState<Department | null>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);

  const rows = departments.data ?? [];
  const selected = rows.find((row) => row.id === selectedId);
  const filtered = sortRecords(
    rows.filter((row) => matchesDepartment(row, search)),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => row.name },
  );
  const selection = useExportSelection(filtered, (row) => row.name, search);

  const openDetails = useCallback(
    (event: MouseEvent<HTMLButtonElement>, id: number) => {
      detailTrigger.current = event.currentTarget;
      setSelectedId(id);
    },
    [],
  );

  const closeDetails = useCallback(() => {
    setSelectedId(null);
  }, []);

  const handleEdit = useCallback((department: Department) => {
    setEditingDepartment(department);
  }, []);

  const handleDelete = useCallback((department: Department) => {
    setDeletingDepartment(department);
  }, []);

  function restoreFocus() {
    if (detailTrigger.current?.isConnected) detailTrigger.current.focus();
    else document.getElementById("stitch-main")?.focus();
  }

  return (
    <div className="grid min-w-0 gap-5">
      <h1 className="sr-only">Departments</h1>
      <DepartmentsToolbar
        searchInput={searchInput}
        hasFilters={Boolean(search.trim() || sort.value !== "newest")}
        onReset={() => {
          resetSearch();
          sort.onChange("newest");
        }}
        rows={filtered}
        selectedRows={selection.selectedRows}
        exportDisabled={!departments.isSuccess}
      />
      <DepartmentsTable
        rows={filtered}
        selection={selection}
        nameSort={sort.name}
        dateSort={sort.date}
        page={page}
        setPage={setPage}
        loading={departments.isPending}
        error={departments.error}
        retry={() => void departments.refetch()}
        onOpenDetails={openDetails}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
      <DepartmentSheet
        department={selected}
        onClose={closeDetails}
        restoreFocus={restoreFocus}
        onEdit={handleEdit}
        onDelete={handleDelete}
        deletePending={remove.isPending}
      />
      {editingDepartment && (
        <DepartmentFormDialog
          record={editingDepartment}
          showTrigger={false}
          open={editingDepartment !== null}
          onOpenChange={(open) => {
            if (!open) setEditingDepartment(null);
          }}
          onSaved={() => {
            setEditingDepartment(null);
            closeDetails();
          }}
        />
      )}
      {deletingDepartment && (
        <ConfirmAction
          title="Remove Department"
          description={`Permanently remove ${deletingDepartment.name} from the department directory?`}
          variant="destructive"
          confirmLabel="Remove Department"
          control={{
            open: deletingDepartment !== null,
            onOpenChange: (open) => {
              if (!open) setDeletingDepartment(null);
            },
          }}
          onConfirm={async () => {
            const result = await remove.mutateAsync(deletingDepartment.id);
            toast.success(result.message ?? "Changes saved");
            setDeletingDepartment(null);
            closeDetails();
          }}
        />
      )}
    </div>
  );
}
