import { useState } from "react";
import { Building2, FolderPlus, MapPinPlus, PackagePlus } from "lucide-react";
import { toast } from "sonner";
import { useSearchFilter } from "@/hooks/use-debounced-search";
import { Button } from "@/components/ui/button";
import { TableCell } from "@/components/ui/table";
import { downloadCsv } from "@/lib/csv";
import { AdministrationActions } from "@/shared/administration-layout";
import { AdminDetails } from "@/shared/admin-workspace";
import { DetailSection } from "@/shared/asset-ui";
import { useExportSelection } from "@/shared/export-selection";
import { lookup, peopleLabel, RecordAction, type ActionField } from "@/shared/record-action";
import { person, related, textValue, type Row } from "@/shared/record-list";
import { RowDetailButton, useRowDetails } from "@/shared/row-action";
import { UserProfileLink } from "@/shared/user-profile-link";
import { ExportCsvButton, matches, stamp, useRecords, WorkflowFilter, WorkflowSearch, WorkflowTable, type Named } from "@/shared/workflow-ui";

export { UsersAdmin, RolesAdmin } from "./admin-directory";

type Catalog = "departments" | "locations" | "categories" | "models";
type CatalogColumn = { label: string; value: (row: Row) => string; userId?: (row: Row) => number | null };
const optionalId = (value: string) => value === "none" ? null : Number(value);
const nameField: ActionField = { name: "name", label: "Name", required: true, minLength: 2, maxLength: 255 };
const description: ActionField = { name: "description", label: "Description", type: "textarea", maxLength: 500 };
const field = (label: string, key: string): CatalogColumn => ({ label, value: (row) => textValue(row, key) });
const managerField: ActionField = {
  ...lookup("managerId", "Department Manager", "/users", peopleLabel, false, { isActive: true }),
  emptyOption: { value: "none", label: "No manager" }, encode: optionalId,
};

const catalog = {
  departments: {
    title: "Departments", singular: "Department", Icon: Building2,
    search: "Search department or manager…",
    fields: [{ ...nameField, label: "Department Name", maxLength: 100 }, description, managerField],
    columns: [
      field("Department Name", "name"), field("Description", "description"),
      { label: "Department Manager", value: (row: Row) => person(related(row, "manager")),
        userId: (row: Row) => typeof row.managerId === "number" ? row.managerId : null },
      field("Active Employees", "memberCount"),
      { label: "Created Date", value: (row: Row) => stamp(textValue(row, "createdAt")) },
    ],
  },
  locations: {
    title: "Locations", singular: "Location", Icon: MapPinPlus,
    search: "Search site, address, city…",
    fields: [
      { ...nameField, label: "Location Name" }, { name: "address", label: "Street Address", type: "textarea", maxLength: 500 },
      { name: "city", label: "City", maxLength: 100 },
    ],
    columns: [field("Location Name", "name"), field("Address", "address"), field("City", "city"), field("Assets at Location", "assetCount")],
  },
  categories: {
    title: "Asset Categories", singular: "Category", Icon: FolderPlus,
    search: "Search category or parent…",
    fields: [{ ...nameField, label: "Category Name" }, description],
    columns: [
      field("Category Name", "name"), field("Description", "description"),
      { label: "Parent Category", value: (row: Row) => row.parentId == null ? "Root" : textValue(related(row, "parent"), "name") },
      field("Child Categories", "childCount"),
    ],
  },
  models: {
    title: "Asset Models", singular: "Model", Icon: PackagePlus,
    search: "Search manufacturer, model…",
    fields: [
      { ...nameField, name: "manufacturer", label: "Manufacturer" },
      lookup("categoryId", "Asset Category", "/categories"),
      { ...nameField, name: "modelName", label: "Model Name" }, description,
    ],
    columns: [
      field("Manufacturer", "manufacturer"), field("Model Name", "modelName"),
      { label: "Category", value: (row: Row) => textValue(related(row, "category"), "name") },
      field("Description", "description"), field("Tracked Assets", "assetCount"),
    ],
  },
} satisfies Record<Catalog, { title: string; singular: string; Icon: typeof Building2; search: string; fields: ActionField[]; columns: CatalogColumn[] }>;

function categoryParentField(rows: Row[], current?: Row): ActionField {
  const excluded = new Set<number>(current ? [current.id] : []);
  const descendants = current ? [current.id] : [];
  for (const parent of descendants) {
    for (const row of rows) {
      if (row.parentId !== parent || excluded.has(row.id)) continue;
      descendants.push(row.id);
      excluded.add(row.id);
    }
  }
  return {
    name: "parentId", label: "Parent Category", type: "select", encode: optionalId,
    emptyOption: { value: "none", label: "Root category" },
    options: rows.filter((row) => !excluded.has(row.id)).map((row) => ({ value: String(row.id), label: textValue(row, "name") })),
  };
}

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
  const counts = new Map<number, number>();
  if (kind === "categories") {
    for (const row of all) {
      if (typeof row.parentId === "number") counts.set(row.parentId, (counts.get(row.parentId) ?? 0) + 1);
    }
  }
  const rows: Row[] = kind === "categories" ? all.map((row) => ({ ...row, childCount: counts.get(row.id) ?? 0 })) : all;
  const selected = rows.find((row) => row.id === details.id);
  const filtered = rows.filter((row) => (!category || String(row.categoryId) === category) &&
    matches(search, ...columns.map(({ value }) => value(row))));
  const targetKey = kind === "models" ? "modelName" : "name";
  const createFields = kind === "categories" ? [...config.fields, categoryParentField(rows)] : config.fields;
  const editFields = kind === "categories" ? [...config.fields, categoryParentField(rows, selected)] : config.fields;
  const { Icon, singular } = config;
  const headers = columns.map(({ label }) => label);
  const selection = useExportSelection(filtered, (row) => textValue(row, targetKey), JSON.stringify([kind, search, category]));
  return <div className="grid min-w-0 gap-5">
    <AdministrationActions title={config.title}>
      <ExportCsvButton disabled={!list.isSuccess} selectedCount={selection.selectedRows.length} totalCount={filtered.length} onExport={(scope) => {
        const exported = scope === "all" ? filtered : selection.selectedRows;
        downloadCsv(`assetflow-${kind}.csv`, [headers, ...exported.map((row) => columns.map(({ value }) => value(row)))]);
        toast.success("CSV exported");
      }} />
      <RecordAction label={`Create ${singular}`} endpoint={`/${kind}`} fields={createFields} submitLabel={`Save ${singular}`} cancelButton
        trigger={<Button><Icon data-icon="inline-start" />Create {singular}</Button>} />
    </AdministrationActions>
    <section aria-label={`Filter ${config.title}`} className="dash-panel dash-filter-bar">
      <WorkflowSearch label={config.search} {...searchInput} />
      {kind === "models" && <WorkflowFilter label="Filter by category" value={category} onChange={(value) => { setCategory(value); setPage(1); }}
        options={[{ value: "", label: "Category: All" }, ...(categories.data ?? []).map(({ id, name }) => ({ value: String(id), label: name }))]} />}
      <span className="dash-mono ms-auto" aria-live="polite">{list.isSuccess ? `Showing ${filtered.length} ${kind}` : "—"}</span>
    </section>
    <WorkflowTable title={config.title} unit={kind} rows={filtered} selection={selection} compact
      headers={headers} page={page} setPage={setPage} loading={list.isPending}
      error={list.error} retry={() => void list.refetch()} empty={`No ${kind} match your filters`}
      render={(row) => columns.map((column, index) => {
        const content = column.value(row);
        return <TableCell className="max-w-96 text-xs" key={column.label}>
          {index === (kind === "models" ? 1 : 0)
            ? <RowDetailButton className="font-medium" aria-label={`Details for ${content}`} onClick={(event) => details.open(event, row.id)}>{content}</RowDetailButton>
            : column.userId ? <UserProfileLink userId={column.userId(row)} label={content} />
              : <span className="line-clamp-2 wrap-break-word whitespace-normal text-muted-foreground">{content}</span>}
        </TableCell>;
      })} />
    <AdminDetails title={`${singular} Details`} recordName={selected && textValue(selected, targetKey)} close={details.close} restoreFocus={details.restoreFocus}
      actions={selected && <RecordAction compact label={`Edit ${singular}`} endpoint={`/${kind}/${selected.id}`} method="PUT"
        onSaved={details.close}
        fields={editFields} initial={Object.fromEntries(editFields.map(({ name, emptyOption }) => [
          name, selected[name] == null ? emptyOption?.value ?? "" : String(selected[name]),
        ]))} submitLabel={`Save ${singular}`} cancelButton />}>
      {selected && <DetailSection title={`${singular} Information`} fields={columns.map((column) => ({
        label: column.label, value: column.userId ? <UserProfileLink userId={column.userId(selected)} label={column.value(selected)} /> : column.value(selected),
      }))} />}
    </AdminDetails>
  </div>;
}
