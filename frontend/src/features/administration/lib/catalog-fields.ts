import type { LucideIcon } from "lucide-react";
import type { ActionField } from "@/shared/record-action";
import { textValue, type Row } from "@/shared/record-list";

export type CatalogColumn = {
  label: string;
  value: (row: Row) => string;
  userId?: (row: Row) => number | null;
};

export interface CatalogConfig {
  title: string;
  singular: string;
  Icon: LucideIcon;
  search: string;
  fields: ActionField[];
  columns: CatalogColumn[];
  columnPriorities?: Partial<Record<string, "medium" | "wide">>;
}

export const optionalId = (value: string) =>
  value === "none" ? null : Number(value);
export const nameField: ActionField = {
  name: "name",
  label: "Name",
  required: true,
  minLength: 2,
  maxLength: 255,
};
export const description: ActionField = {
  name: "description",
  label: "Description",
  type: "textarea",
  maxLength: 500,
};
export const field = (label: string, key: string): CatalogColumn => ({
  label,
  value: (row) => textValue(row, key),
});
