import { useState } from "react";
import { toast } from "sonner";
import { useSearchFilter } from "@/components/data-table/use-debounced-search";
import { Button } from "@/components/ui/button";
import { TableCell } from "@/components/ui/table";
import { downloadCsv } from "@/lib/csv";
import { AdministrationActions } from "@/shared/administration-layout";
import { AdminDetails } from "@/shared/admin-workspace";
import { DetailSection } from "@/shared/asset-ui";
import { useExportSelection } from "@/components/data-table/export-selection";
import { ConfirmRecordAction, RecordAction } from "@/shared/record-action";
import { textValue, type Row } from "@/shared/record-list";
import { RowDetailButton, useRowDetails } from "@/shared/row-action";
import { UserProfileLink } from "@/shared/user-profile-link";
import {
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
import { locationCatalog } from "../locations/catalog";
import { modelCatalog } from "../models/catalog";

type Catalog = "departments" | "locations" | "categories" | "models";

const catalog = {
  departments: departmentCatalog,
  locations: locationCatalog,
  categories: categoryCatalog,
  models: modelCatalog,
} satisfies Record<Catalog, CatalogConfig>;

export function CatalogAdmin({ kind }: { kind: Catalog }) {
  const config = catalog[kind];
  const columns: CatalogColumn[] = config.columns;
  const list = useRecords<Row>(`/${kind}`);
  const categories = useRecords<Named>("/categories", kind === "models");
  const details = useRowDetails();
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const { search, searchInput } = useSearchFilter(setPage);
  const all = list.data ?? [];
  const rows = kind === "categories" ? withCategoryChildCounts(all) : all;
  const selected = rows.find((row) => row.id === details.id);
  const filtered = rows.filter(
    (row) =>
      (!category || String(row.categoryId) === category) &&
      matches(search, ...columns.map(({ value }) => value(row))),
  );
  const targetKey = kind === "models" ? "modelName" : "name";
  const createFields =
    kind === "categories"
      ? [...config.fields, categoryParentField(rows)]
      : config.fields;
  const editFields =
    kind === "categories"
      ? [...config.fields, categoryParentField(rows, selected)]
      : config.fields;
  const { Icon, singular } = config;
  const headers = columns.map(({ label }) => label);
  const selection = useExportSelection(
    filtered,
    (row) => textValue(row, targetKey),
    JSON.stringify([kind, search, category]),
  );
  return (
    <div className="grid min-w-0 gap-5">
      <AdministrationActions title={config.title}>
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
        className="dash-panel dash-filter-bar"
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
        <span className="dash-mono ms-auto" aria-live="polite">
          {list.isSuccess ? `Showing ${filtered.length} ${kind}` : "—"}
        </span>
      </section>
      <WorkflowTable
        title={config.title}
        unit={kind}
        rows={filtered}
        selection={selection}
        compact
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
              <TableCell className="max-w-96 text-xs" key={column.label}>
                {index === (kind === "models" ? 1 : 0) ? (
                  <RowDetailButton
                    className="font-medium"
                    aria-label={`Details for ${content}`}
                    onClick={(event) => details.open(event, row.id)}
                  >
                    {content}
                  </RowDetailButton>
                ) : column.userId ? (
                  <UserProfileLink
                    userId={column.userId(row)}
                    label={content}
                  />
                ) : (
                  <span className="line-clamp-2 wrap-break-word whitespace-normal text-muted-foreground">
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
