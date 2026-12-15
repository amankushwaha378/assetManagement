import { PackagePlus } from "lucide-react";
import { lookup } from "@/shared/record-action";
import { related, textValue, type Row } from "@/shared/record-list";
import { description, field, nameField, type CatalogConfig } from "../catalog-fields";

export const modelCatalog: CatalogConfig = {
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
};
