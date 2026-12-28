import { PackagePlus } from "lucide-react";
import { lookup } from "@/shared/record-action";
import { related, textValue, type Row } from "@/shared/record-list";
import { stamp } from "@/lib/record-format";
import {
  description,
  field,
  nameField,
  type CatalogConfig,
} from "./catalog-fields";

import { getCategories } from "../services/catalog.service";

export const modelCatalog: CatalogConfig = {
  title: "Asset Models",
  singular: "Model",
  Icon: PackagePlus,
  search: "Search manufacturer, model…",
  columnPriorities: {
    Manufacturer: "medium",
    Category: "medium",
    Description: "wide",
    "Created Date": "wide",
  },
  fields: [
    {
      ...nameField,
      name: "manufacturer",
      label: "Manufacturer",
      placeholder: "Choose an existing name or type a new one",
    },
    { ...lookup("categoryId", "Asset Category", "/categories"), loadOptions: getCategories },
    { ...nameField, name: "modelName", label: "Model Name" },
    description,
  ],
  columns: [
    field("Manufacturer", "manufacturer"),
    field("Model Name", "modelName"),
    {
      label: "Category",
      value: (row: Row) => textValue(related(row, "category"), "name"),
    },
    field("Description", "description"),
    field("Tracked Assets", "assetCount"),
    {
      label: "Created Date",
      value: (row) => stamp(textValue(row, "createdAt")),
    },
  ],
};

export function modelFields(rows: Row[]) {
  const names = new Map<string, string>();
  for (const row of [...rows].sort((a, b) => a.id - b.id)) {
    const manufacturer = textValue(row, "manufacturer").trim();
    const key = manufacturer.toLowerCase();
    if (manufacturer && !names.has(key)) names.set(key, manufacturer);
  }
  const suggestions = [...names.values()].sort((a, b) => a.localeCompare(b));
  return modelCatalog.fields.map((field) =>
    field.name === "manufacturer" ? { ...field, suggestions } : field,
  );
}
