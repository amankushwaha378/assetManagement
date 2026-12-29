import { useCallback, useRef, useState, type MouseEvent } from "react";
import { toast } from "sonner";
import { ConfirmAction } from "@/components/common/feedback";
import { sortRecords } from "@/components/data-table/record-sort";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useCategories, useDeleteCategory } from "@/hooks/use-categories";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useExportSelection } from "@/hooks/use-export-selection";
import { useRecordSort } from "@/hooks/use-record-sort";
import { stamp } from "@/lib/record-format";
import { CategoryFormDialog } from "./components/form-dialog";
import { CategorySheet } from "./components/sheet/page";
import { CategoriesTable } from "./components/table";
import { CategoriesToolbar } from "./components/toolbar";
import type { Category } from "./lib/types";

export default function CategoriesPage() {
  const categories = useCategories();
  const remove = useDeleteCategory();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [page, setPage] = useState(1);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);

  const rows = categories.data ?? [];
  const selected = rows.find((row) => row.id === selectedId);
  const query = search.trim().toLowerCase();
  const filtered = sortRecords(
    rows.filter((row) =>
      [row.name, row.description || "-", stamp(row.createdAt)].some((value) =>
        value.toLowerCase().includes(query),
      ),
    ),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => row.name },
  );
  const selection = useExportSelection(filtered, (row) => row.name, search);

  const openDetails = useCallback((event: MouseEvent<HTMLButtonElement>, id: number) => {
    detailTrigger.current = event.currentTarget;
    setSelectedId(id);
  }, []);
  const closeDetails = () => setSelectedId(null);

  function onDeleteOpenChange(open: boolean) {
    if (!open) setDeletingCategory(null);
  }

  function restoreFocus() {
    if (detailTrigger.current?.isConnected) detailTrigger.current.focus();
    else document.getElementById("stitch-main")?.focus();
  }

  const deleteBlockers: string[] = [];
  if (deletingCategory && deletingCategory.modelCount > 0) deleteBlockers.push("asset models");
  if (deletingCategory?.hasRequests) deleteBlockers.push("asset requests");

  return (
    <div className="grid min-w-0 gap-5">
      <h1 className="sr-only">Asset Categories</h1>
      <CategoriesToolbar
        searchInput={searchInput}
        hasFilters={Boolean(query || sort.value !== "newest")}
        onReset={() => {
          resetSearch();
          sort.onChange("newest");
        }}
        rows={filtered}
        selectedRows={selection.selectedRows}
        exportDisabled={!categories.isSuccess}
      />
      <CategoriesTable
        rows={filtered}
        selection={selection}
        nameSort={sort.name}
        dateSort={sort.date}
        page={page}
        setPage={setPage}
        loading={categories.isPending}
        error={categories.error}
        retry={() => void categories.refetch()}
        onOpenDetails={openDetails}
        onEdit={setEditingCategory}
        onDelete={setDeletingCategory}
      />
      <CategorySheet
        category={selected}
        onClose={closeDetails}
        restoreFocus={restoreFocus}
        onEdit={setEditingCategory}
        onDelete={setDeletingCategory}
        deletePending={remove.isPending}
      />
      {editingCategory && (
        <CategoryFormDialog
          record={editingCategory}
          showTrigger={false}
          open
          onOpenChange={(open) => {
            if (!open) setEditingCategory(null);
          }}
          onSaved={closeDetails}
        />
      )}
      {deletingCategory && (
        deleteBlockers.length > 0 ? (
          <AlertDialog open onOpenChange={onDeleteOpenChange}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Category is in use</AlertDialogTitle>
                <AlertDialogDescription>
                  This category cannot be deleted because it is linked to {deleteBlockers.join(" and ")}.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>OK</AlertDialogCancel>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <ConfirmAction
            title="Delete Category"
            description={`Permanently delete ${deletingCategory.name}?`}
            variant="destructive"
            confirmLabel="Delete Category"
            control={{ open: true, onOpenChange: onDeleteOpenChange }}
            onConfirm={async () => {
              const result = await remove.mutateAsync(deletingCategory.id);
              toast.success(result.message ?? "Category deleted");
              closeDetails();
            }}
          />
        )
      )}
    </div>
  );
}
