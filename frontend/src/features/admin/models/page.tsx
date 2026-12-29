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
import { useCategories } from "@/hooks/use-categories";
import { useModels, useDeleteModel } from "@/hooks/use-models";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { useExportSelection } from "@/hooks/use-export-selection";
import { useRecordSort } from "@/hooks/use-record-sort";
import { stamp } from "@/lib/record-format";
import { ModelFormDialog } from "./components/form-dialog";
import { ModelSheet } from "./components/sheet/page";
import { ModelsTable } from "./components/table";
import { ModelsToolbar } from "./components/toolbar";
import type { Model } from "./lib/types";

function getDeleteBlockers(model: Model) {
  const blockers: string[] = [];
  if (model.assetCount > 0) blockers.push("registered assets");
  if (model.hasRequests) blockers.push("asset requests");
  return blockers;
}

export default function ModelsPage() {
  const models = useModels();
  const categories = useCategories();
  const remove = useDeleteModel();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editingModel, setEditingModel] = useState<Model | null>(null);
  const [deletingModel, setDeletingModel] = useState<Model | null>(null);
  const [page, setPage] = useState(1);
  const [categoryId, setCategoryId] = useState("all");
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);

  const rows = models.data ?? [];
  const selected = rows.find((row) => row.id === selectedId);
  const query = search.trim().toLowerCase();
  const filtered = sortRecords(
    rows.filter((row) =>
      (categoryId === "all" || String(row.categoryId) === categoryId) &&
      [
        row.manufacturer,
        row.modelName,
        row.category.name,
        row.description || "—",
        String(row.assetCount),
        stamp(row.createdAt),
      ].some((value) => value.toLowerCase().includes(query)),
    ),
    sort.value,
    (row) => row.createdAt,
    { name: (row) => row.modelName },
  );
  const selection = useExportSelection(
    filtered,
    (row) => row.modelName,
    JSON.stringify([search, categoryId]),
  );
  const manufacturers = new Map<string, string>();
  for (const row of [...rows].sort((a, b) => a.id - b.id)) {
    const name = row.manufacturer.trim();
    const key = name.toLowerCase();
    if (name && !manufacturers.has(key)) manufacturers.set(key, name);
  }
  const manufacturerSuggestions = [...manufacturers.values()].sort((a, b) => a.localeCompare(b));

  const openDetails = useCallback((event: MouseEvent<HTMLButtonElement>, id: number) => {
    detailTrigger.current = event.currentTarget;
    setSelectedId(id);
  }, []);
  const closeDetails = () => setSelectedId(null);

  function onDeleteOpenChange(open: boolean) {
    if (!open) setDeletingModel(null);
  }

  function restoreFocus() {
    if (detailTrigger.current?.isConnected) detailTrigger.current.focus();
    else document.getElementById("stitch-main")?.focus();
  }

  const deleteBlockers = deletingModel ? getDeleteBlockers(deletingModel) : [];

  return (
    <div className="grid min-w-0 gap-5">
      <h1 className="sr-only">Asset Models</h1>
      <ModelsToolbar
        searchInput={searchInput}
        categoryId={categoryId}
        categories={categories.data ?? []}
        onCategoryChange={(id) => {
          setCategoryId(id);
          setPage(1);
        }}
        manufacturerSuggestions={manufacturerSuggestions}
        hasFilters={Boolean(query || categoryId !== "all" || sort.value !== "newest")}
        onReset={() => {
          resetSearch();
          setCategoryId("all");
          sort.onChange("newest");
        }}
        rows={filtered}
        selectedRows={selection.selectedRows}
        exportDisabled={!models.isSuccess}
      />
      <ModelsTable
        rows={filtered}
        selection={selection}
        nameSort={sort.name}
        dateSort={sort.date}
        page={page}
        setPage={setPage}
        loading={models.isPending}
        error={models.error}
        retry={() => void models.refetch()}
        onOpenDetails={openDetails}
        onEdit={setEditingModel}
        onDelete={setDeletingModel}
        deleteBlockers={getDeleteBlockers}
      />
      <ModelSheet
        model={selected}
        onClose={closeDetails}
        restoreFocus={restoreFocus}
        onEdit={setEditingModel}
        onDelete={setDeletingModel}
        deletePending={remove.isPending}
      />
      {editingModel && (
        <ModelFormDialog
          record={editingModel}
          manufacturerSuggestions={manufacturerSuggestions}
          showTrigger={false}
          open
          onOpenChange={(open) => {
            if (!open) setEditingModel(null);
          }}
          onSaved={closeDetails}
        />
      )}
      {deletingModel && (
        deleteBlockers.length > 0 ? (
          <AlertDialog open onOpenChange={onDeleteOpenChange}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Model is in use</AlertDialogTitle>
                <AlertDialogDescription>
                  This model cannot be deleted because it is linked to {deleteBlockers.join(" and ")}.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>OK</AlertDialogCancel>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <ConfirmAction
            title="Delete Model"
            description={`Permanently delete ${deletingModel.modelName}?`}
            variant="destructive"
            confirmLabel="Delete Model"
            control={{ open: true, onOpenChange: onDeleteOpenChange }}
            onConfirm={async () => {
              const result = await remove.mutateAsync(deletingModel.id);
              toast.success(result.message ?? "Model deleted");
              closeDetails();
            }}
          />
        )
      )}
    </div>
  );
}
