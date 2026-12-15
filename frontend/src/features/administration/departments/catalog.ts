import { Building2 } from "lucide-react";
import { lookup, peopleLabel, type ActionField } from "@/shared/record-action";
import { person, related, textValue, type Row } from "@/shared/record-list";
import { stamp } from "@/lib/record-format";
import { description, field, nameField, optionalId } from "../catalog-fields";

const managerField: ActionField = {
  ...lookup("managerId", "Department Manager", "/users", peopleLabel, false, { isActive: true }),
  emptyOption: { value: "none", label: "No manager" }, encode: optionalId,
};

export const departmentCatalog = {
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
};
