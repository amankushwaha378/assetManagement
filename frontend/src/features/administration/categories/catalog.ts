import { FolderPlus } from "lucide-react";
import { textValue } from "@/shared/record-list";
import { stamp } from "@/lib/record-format";
import {
  description,
  field,
  nameField,
  type CatalogConfig,
} from "../catalog-fields";

export const categoryCatalog: CatalogConfig = {
  title: "Asset Categories",
  singular: "Category",
  Icon: FolderPlus,
  search: "Search categories…",
  fields: [{ ...nameField, label: "Category Name" }, description],
  columnPriorities: { Description: "wide", "Created Date": "wide" },
  columns: [
    field("Category Name", "name"),
    field("Description", "description"),
    {
      label: "Created Date",
      value: (row) => stamp(textValue(row, "createdAt")),
    },
  ],
};
