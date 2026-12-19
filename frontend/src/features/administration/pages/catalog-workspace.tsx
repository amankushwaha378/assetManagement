import { RecordSort, sortRecords, useRecordSort } from "@/components/data-table/record-sort";
import { useState } from "react";
import { toast } from "sonner";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { Button } from "@/components/ui/button";
import { TableCell } from "@/components/ui/table";
import { downloadCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { AdministrationActions } from "@/shared/administration-layout";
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
  WorkflowSearch,
  WorkflowTable,
  type Named,
} from "@/shared/workflow-ui";
import type { CatalogColumn, CatalogConfig } from "../catalog-fields";
import {
  categoryCatalog,
  categoryParentField,
  withCategoryChildCounts,
} from "../categories/catalog";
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
  const managerColumn = kind === "departments" ? columns.find((column) => column.label === "Department Manager") : undefined;
  const identityContextLabels: Partial<Record<Catalog, string[]>> = {
    categories: ["Parent Category"],
    models: ["Manufacturer", "Category"],
  };
  const identityContextColumns = columns.filter(({ label }) => identityContextLabels[kind]?.includes(label));
  const list = useRecords<Row>(`/${kind}`);
  const categories = useRecords<Named>("/categories", kind === "models");
  const details = useRowDetails();
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const all = list.data ?? [];
  const rows = kind === "categories" ? withCategoryChildCounts(all) : all;
  const selected = rows.find((row) => row.id === details.id);
  const targetKey = kind === "models" ? "modelName" : "name";
  const filtered = sortRecords(rows.filter(
    (row) =>
      (!category || String(row.categoryId) === category) &&
      matches(search, ...columns.map(({ value }) => value(row))),
  ), sort.value, (row) => textValue(row, "createdAt"), { name: (row) => textValue(row, targetKey) });
  const createFields =
    kind === "categories"
      ? [...config.fields, categoryParentField(rows)]
      : kind === "models" ? modelFields(rows) : config.fields;
  const editFields =
    kind === "categories"
      ? [...config.fields, categoryParentField(rows, selected)]
      : createFields;
  const { Icon, singular } = config;
  const headers = columns.map(({ label }) => label);
  const selection = useExportSelection(
    filtered,
    (row) => textValue(row, targetKey),
    JSON.stringify([kind, search, category]),
  );
  return (
    <div className="grid min-w-0 gap-5">
      <AdministrationActions title={config.title} compact={responsive}>
        <ExportCsvButton
          disabled={!list.isSuccess}
          selectedCount={selection.selectedRows.length}
          totalCount={filtered.length}
          onExport={(scope) => {
            const exported =
              scope === "all" ? filtered : selection.selectedRows;
            downloadCsv(`assetflow-${kind}.csv`, [
              headers,
              ...exported.map((row) => columns.map(({ value }) => value(row))),
            ]);
            toast.success("CSV exported");
          }}
        />
        <RecordAction
          responsive={responsive}
          label={`Create ${singular}`}
          endpoint={`/${kind}`}
          fields={createFields}
          submitLabel={`Save ${singular}`}
          cancelButton
          trigger={
            <Button>
              <Icon data-icon="inline-start" />
              Create {singular}
            </Button>
          }
        />
      </AdministrationActions>
      <section
        aria-label={`Filter ${config.title}`}
        data-responsive-filters={responsive || undefined}
        className={cn("dash-panel", responsive ? "flex min-w-0 flex-wrap items-center gap-1.5 px-2 py-2 lg:gap-2 lg:px-4 lg:py-3" : "dash-filter-bar")}
      >
        <WorkflowSearch label={config.search} {...searchInput} />
        {kind === "models" && (
          <WorkflowFilter
            label="Filter by category"
            value={category}
            onChange={(value) => {
              setCategory(value);
              setPage(1);
            }}
            options={[
              { value: "", label: "Category: All" },
              ...(categories.data ?? []).map(({ id, name }) => ({
                value: String(id),
                label: name,
              })),
            ]}
          />
        )}
        <RecordSort {...sort} name={kind === "models" ? "Model" : "Name"} />
        <ResetFiltersButton onReset={() => {
          resetSearch(); setCategory(""); sort.onChange("newest");
        }} />
        <span className={cn("dash-mono ms-auto", responsive && "max-lg:sr-only")} aria-live="polite">
          {list.isSuccess ? `Showing ${filtered.length} ${kind}` : "—"}
        </span>
      </section>
      <WorkflowTable
        title={config.title}
        unit={kind}
        rows={filtered}
        selection={selection}
        compact
        responsive={responsive}
        columnPriorities={config.columnPriorities}
        className={responsive ? "max-lg:[&>[data-slot=table-panel-header]]:min-h-9 max-lg:[&>[data-slot=table-panel-header]]:px-2 max-lg:[&>[data-slot=table-panel-header]]:py-1 max-lg:[&_[data-slot=table-cell]]:py-1.5" : undefined}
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
              <TableCell className="max-w-96 text-xs" key={column.label} data-column-priority={config.columnPriorities?.[column.label]}>
                {index === (kind === "models" ? 1 : 0) ? (
                  <>
                    <RowDetailButton
                      className={cn("font-medium", responsive && "min-w-0 wrap-anywhere")}
                      aria-label={`Details for ${content}`}
                      onClick={(event) => details.open(event, row.id)}
                    >
                      {content}
                    </RowDetailButton>
                    {identityContextColumns.map((contextColumn) => (
                      <div key={contextColumn.label} className="text-xs text-muted-foreground wrap-anywhere @min-[36rem]/responsive-table:hidden">
                        {contextColumn.label}: {contextColumn.value(row)}
                      </div>
                    ))}
                    {managerColumn && <div className="text-xs text-muted-foreground wrap-anywhere @min-[36rem]/responsive-table:hidden">
                      Manager: <UserProfileLink userId={managerColumn.userId?.(row)} label={managerColumn.value(row)} className="wrap-anywhere" />
                    </div>}
                  </>
                ) : column.userId ? (
                  <UserProfileLink
                    userId={column.userId(row)}
                    label={content}
                    className={responsive ? "wrap-anywhere" : undefined}
                  />
                ) : (
                  <span className={cn("line-clamp-2 whitespace-normal text-muted-foreground", responsive ? "wrap-anywhere" : "wrap-break-word")}>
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
                fields={editFields}
                initial={Object.fromEntries(
                  editFields.map(({ name, emptyOption }) => [
                    name,
                    selected[name] == null
                      ? (emptyOption?.value ?? "")
                      : String(selected[name]),
                  ]),
                )}
                submitLabel={`Save ${singular}`}
                cancelButton
              />
              {kind === "departments" && (
                <ConfirmRecordAction
                  label="Remove Department"
                  description={`Permanently remove ${textValue(selected, "name")} from the department directory?`}
                  endpoint={`/departments/${selected.id}`}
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
