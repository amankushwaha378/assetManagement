import { sortRecords } from "@/components/data-table/record-sort";
import { useRecordSort } from "@/hooks/use-record-sort";
import { useState } from "react";
import { toast } from "sonner";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { Button } from "@/components/ui/button";
import { TableCell } from "@/components/ui/table";
import { downloadCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import { CatalogDetails } from "../components/CatalogDetails";
import { ModelRowActions } from "../components/ModelRowActions";
import { useCatalog, useCatalogCategories, useCreateCatalogEntry } from "@/hooks/useCatalog";
import type { Catalog } from "../lib/administration.types";
import { useExportSelection } from "@/hooks/use-export-selection";
import { RecordAction } from "@/shared/record-action";
import { textValue } from "@/shared/record-list";
import { RowDetailButton } from "@/shared/row-action";
import { useRowDetails } from "@/hooks/use-row-details";
import {
  ResetFiltersButton,
  ExportCsvButton,
  matches,
  WorkflowFilter,
  WorkflowFilterBar,
  WorkflowSearch,
  WorkflowTable,
} from "@/shared/workflow-ui";
import type { CatalogColumn, CatalogConfig } from "../lib/catalog-fields";
import { categoryCatalog } from "../lib/category-catalog";
import { modelCatalog, modelFields } from "../lib/model-catalog";

type CatalogPageKind = Exclude<Catalog, "departments">;

const catalog = {
  categories: categoryCatalog,
  models: modelCatalog,
} satisfies Record<CatalogPageKind, CatalogConfig>;

export default function CatalogPage({ kind }: { kind: CatalogPageKind }) {
  const config: CatalogConfig = catalog[kind];
  const columns: CatalogColumn[] = config.columns;
  const responsive = Boolean(config.columnPriorities);
  const identityContextLabels: Partial<Record<CatalogPageKind, string[]>> = {
    models: ["Manufacturer", "Category"],
  };
  const identityContextColumns = columns.filter(({ label }) =>
    identityContextLabels[kind]?.includes(label),
  );
  const list = useCatalog(kind);
  const categories = useCatalogCategories(kind === "models");
  const create = useCreateCatalogEntry(kind);
  const details = useRowDetails();
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const sort = useRecordSort(setPage);
  const { search, searchInput, resetSearch } = useSearchFilter(setPage);
  const rows = list.data ?? [];
  const selected = rows.find((row) => row.id === details.id);
  const targetKey = kind === "models" ? "modelName" : "name";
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
  const detailProps = { kind, singular, targetKey, responsive, fields, columns };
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
            save={create.mutateAsync}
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
        headers={kind === "models" ? [...headers, "Actions"] : headers}
        page={page}
        setPage={setPage}
        loading={list.isPending}
        error={list.error}
        retry={() => void list.refetch()}
        empty={`No ${kind} match your filters`}
        render={(row) => (
          <>
            {columns.map((column, index) => {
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
                        id={kind === "models" ? `model-details-${row.id}` : undefined}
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
            })}
            {kind === "models" && (
              <TableCell className="text-right">
                <ModelRowActions record={row} fields={fields} />
              </TableCell>
            )}
          </>
        )}
      />
      <CatalogDetails
        record={selected}
        {...detailProps}
        close={details.close}
        restoreFocus={details.restoreFocus}
      />
    </div>
  );
}
