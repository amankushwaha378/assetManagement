import {
  sortRecords,
  useRecordSort,
} from "@/components/data-table/record-sort";
import { useState } from "react";
import { toast } from "sonner";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { TableCell } from "@/components/ui/table";
import { downloadCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { AdminDetails } from "@/shared/admin-workspace";
import { DetailSection } from "@/shared/asset-ui";
import { useExportSelection } from "@/components/data-table/export-selection";
import { ConfirmRecordAction, RecordAction } from "@/shared/record-action";
import { textValue, type Row } from "@/shared/record-list";
import { RowDetailButton, useRowDetails } from "@/shared/row-action";
import { UserProfileLink } from "@/shared/user-profile-link";
import {
  ResetFiltersButton,
  ExportCsvButton,
  matches,
  useRecords,
  WorkflowFilter,
  WorkflowFilterBar,
  WorkflowSearch,
  WorkflowTable,
  type Named,
} from "@/shared/workflow-ui";
import type { CatalogColumn, CatalogConfig } from "../catalog-fields";
import { categoryCatalog } from "../categories/catalog";
import { departmentCatalog } from "../departments/catalog";
import { modelCatalog, modelFields } from "../models/catalog";

type Catalog = "departments" | "categories" | "models";

const catalog = {
  departments: departmentCatalog,
  categories: categoryCatalog,
  models: modelCatalog,
} satisfies Record<Catalog, CatalogConfig>;

export function CatalogAdmin({ kind }: { kind: Catalog }) {
  const config: CatalogConfig = catalog[kind];
  const columns: CatalogColumn[] = config.columns;
  const responsive = Boolean(config.columnPriorities);
  const managerColumn =
    kind === "departments"
      ? columns.find((column) => column.label === "Department Manager")
      : undefined;
  const identityContextLabels: Partial<Record<Catalog, string[]>> = {
    models: ["Manufacturer", "Category"],
  };
  const identityContextColumns = columns.filter(({ label }) =>
    identityContextLabels[kind]?.includes(label),
  );
  const list = useRecords<Row>(`/${kind}`);
  const categories = useRecords<Named>("/categories", kind === "models");
  const details = useRowDetails();
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const rows = list.data ?? [];
  const selected = rows.find((row) => row.id === details.id);
  const targetKey = kind === "models" ? "modelName" : "name";
  const deleteBlockers = [];
  if (kind === "categories" && Number(selected?.modelCount) > 0)
    deleteBlockers.push("asset models");
  if (kind === "models" && Number(selected?.assetCount) > 0)
    deleteBlockers.push("registered assets");
  if (kind !== "departments" && selected?.hasRequests === true)
    deleteBlockers.push("asset requests");
  const filtered = sortRecords(
    rows.filter(
      (row) =>
        (!category || String(row.categoryId) === category) &&
        matches(search, ...columns.map(({ value }) => value(row))),
    ),
    sort.value,
    (row) => textValue(row, "createdAt"),
    { name: (row) => textValue(row, targetKey) },
  );
  const fields = kind === "models" ? modelFields(rows) : config.fields;
  const { Icon, singular } = config;
  const headers = columns.map(({ label }) => label);
  const hasFilters = Boolean(
    search.trim() || category || sort.value !== "newest",
  );
  const selection = useExportSelection(
    filtered,
    (row) => textValue(row, targetKey),
    JSON.stringify([kind, search, category]),
  );
  return (
    <div className="grid min-w-0 gap-5">
      <h1 className="sr-only">{config.title}</h1>
      <WorkflowFilterBar
        label={`Filter ${config.title}`}
        responsive={responsive}
      >
        <div className="min-w-0 basis-full @min-[36rem]/filter-bar:flex-[1_1_12rem] @min-[36rem]/filter-bar:max-w-80 [&_[data-slot=filter-search]]:w-full">
          <WorkflowSearch label={config.search} {...searchInput} />
        </div>
        {kind === "models" && (
          <WorkflowFilter
            label="Filter by category"
            fieldLabel="Category"
            value={category}
            onChange={(value) => {
              setCategory(value);
              setPage(1);
            }}
            options={[
              { value: "", label: "All" },
              ...(categories.data ?? []).map(({ id, name }) => ({
                value: String(id),
                label: name,
              })),
            ]}
          />
        )}
        {hasFilters && (
          <ResetFiltersButton
            disabled={false}
            onReset={() => {
              resetSearch();
              setCategory("");
              sort.onChange("newest");
            }}
          />
        )}
        <div
          role="group"
          aria-label={`${config.title} actions`}
          className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2 pointer-coarse:[&>button]:min-h-11"
        >
          <ExportCsvButton
            disabled={!list.isSuccess}
            selectedCount={selection.selectedRows.length}
            totalCount={filtered.length}
            onExport={(scope) => {
              const exported =
                scope === "all" ? filtered : selection.selectedRows;
              downloadCsv(`assetflow-${kind}.csv`, [
                headers,
                ...exported.map((row) =>
                  columns.map(({ value }) => value(row)),
                ),
              ]);
              toast.success("CSV exported");
            }}
          />
          <RecordAction
            responsive={responsive}
            label={`Create ${singular}`}
            endpoint={`/${kind}`}
            fields={fields}
            submitLabel={`Save ${singular}`}
            cancelButton
            trigger={
              <Button>
                <Icon data-icon="inline-start" />
                Create {singular}
              </Button>
            }
          />
        </div>
      </WorkflowFilterBar>
      <WorkflowTable
        title={config.title}
        unit={kind}
        rows={filtered}
        selection={selection}
        compact
        responsive={responsive}
        columnPriorities={config.columnPriorities}
        className={
          responsive ? "max-lg:[&_[data-slot=table-cell]]:py-1.5" : undefined
        }
        sortHeaders={{
          [`${singular} Name`]: sort.name,
          "Created Date": sort.date,
        }}
        headers={headers}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        empty={`No ${kind} match your filters`}
        render={(row) =>
          columns.map((column, index) => {
            const content = column.value(row);
            return (
              <TableCell
                className="max-w-96 text-xs"
                key={column.label}
                data-column-priority={config.columnPriorities?.[column.label]}
              >
                {index === (kind === "models" ? 1 : 0) ? (
                  <>
                    <RowDetailButton
                      className={cn(
                        "font-medium",
                        responsive && "min-w-0 wrap-anywhere",
                      )}
                      aria-label={`Details for ${content}`}
                      onClick={(event) => details.open(event, row.id)}
                    >
                      {content}
                    </RowDetailButton>
                    {identityContextColumns.map((contextColumn) => (
                      <div
                        key={contextColumn.label}
                        className="text-xs text-muted-foreground wrap-anywhere @min-[36rem]/responsive-table:hidden"
                      >
                        {contextColumn.label}: {contextColumn.value(row)}
                      </div>
                    ))}
                    {managerColumn && (
                      <div className="text-xs text-muted-foreground wrap-anywhere @min-[36rem]/responsive-table:hidden">
                        Manager: {managerColumn.value(row)}
                      </div>
                    )}
                  </>
                ) : (
                  <span
                    className={cn(
                      "line-clamp-2 whitespace-normal text-muted-foreground",
                      responsive ? "wrap-anywhere" : "wrap-break-word",
                    )}
                  >
                    {content}
                  </span>
                )}
              </TableCell>
            );
          })
        }
      />
      <AdminDetails
        title={`${singular} Details`}
        recordName={selected && textValue(selected, targetKey)}
        close={details.close}
        restoreFocus={details.restoreFocus}
        actions={
          selected && (
            <>
              <RecordAction
                compact
                responsive={responsive}
                label={`Edit ${singular}`}
                endpoint={`/${kind}/${selected.id}`}
                method="PUT"
                onSaved={details.close}
                fields={fields}
                initial={Object.fromEntries(
                  fields.map(({ name, emptyOption }) => [
                    name,
                    selected[name] == null
                      ? (emptyOption?.value ?? "")
                      : String(selected[name]),
                  ]),
                )}
                submitLabel={`Save ${singular}`}
                cancelButton
              />
              {deleteBlockers.length > 0 ? (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm">
                      Delete {singular}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{singular} is in use</AlertDialogTitle>
                      <AlertDialogDescription>
                        This {singular.toLowerCase()} cannot be deleted because
                        it is linked to {deleteBlockers.join(", ")}.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>OK</AlertDialogCancel>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : (
                <ConfirmRecordAction
                  label={
                    kind === "departments"
                      ? "Remove Department"
                      : `Delete ${singular}`
                  }
                  description={
                    kind === "departments"
                      ? `Permanently remove ${textValue(selected, "name")} from the department directory?`
                      : `Permanently delete ${textValue(selected, targetKey)}?`
                  }
                  endpoint={`/${kind}/${selected.id}`}
                  method="DELETE"
                  variant="destructive"
                  onSaved={details.close}
                />
              )}
            </>
          )
        }
      >
        {selected && (
          <DetailSection
            title={`${singular} Information`}
            fields={columns.map((column) => ({
              label: column.label,
              value: column.userId ? (
                <UserProfileLink
                  userId={column.userId(selected)}
                  label={column.value(selected)}
                />
              ) : (
                column.value(selected)
              ),
            }))}
          />
        )}
      </AdminDetails>
    </div>
  );
}
