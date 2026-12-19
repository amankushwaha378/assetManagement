import { FolderPlus } from "lucide-react";
import type { ActionField } from "@/shared/record-action";
import { related, textValue, type Row } from "@/shared/record-list";
import { description, field, nameField, optionalId, type CatalogConfig } from "../catalog-fields";

export const categoryCatalog: CatalogConfig = {
  title: "Asset Categories", singular: "Category", Icon: FolderPlus,
  search: "Search category or parent…",
  fields: [{ ...nameField, label: "Category Name" }, description],
  columnPriorities: { Description: "wide", "Parent Category": "medium" },
  columns: [
    field("Category Name", "name"), field("Description", "description"),
    { label: "Parent Category", value: (row: Row) => row.parentId == null ? "Root" : textValue(related(row, "parent"), "name") },
    field("Child Categories", "childCount"),
  ],
};

export function withCategoryChildCounts(rows: Row[]): Row[] {
  const counts = new Map<number, number>();
  for (const row of rows) {
    if (typeof row.parentId === "number") counts.set(row.parentId, (counts.get(row.parentId) ?? 0) + 1);
  }
  return rows.map((row) => ({ ...row, childCount: counts.get(row.id) ?? 0 }));
}

export function categoryParentField(rows: Row[], current?: Row): ActionField {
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
