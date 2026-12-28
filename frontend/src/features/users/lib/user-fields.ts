import { roleLabel } from "@/lib/record-format";
import { lookup, type ActionField } from "@/shared/record-action";

import { getUserDepartments, getUserRoles } from "../services/users.service";

export function userProfileInput(fields: Record<string, unknown>) {
  return {
    firstName: fields.firstName as string,
    lastName: fields.lastName as string,
    email: fields.email as string,
    departmentId: fields.departmentId as number | null | undefined,
  };
}

export const userFields: ActionField[] = [
  {
    name: "firstName",
    label: "First Name",
    required: true,
    minLength: 2,
    maxLength: 100,
  },
  {
    name: "lastName",
    label: "Last Name",
    required: true,
    minLength: 2,
    maxLength: 100,
  },
  {
    name: "email",
    label: "Work Email",
    required: true,
    type: "email",
    maxLength: 255,
  },
  {
    ...lookup(
      "departmentId",
      "Primary Department",
      "/departments",
      "name",
      false,
    ),
    loadOptions: getUserDepartments,
    emptyOption: { value: "none", label: "No department" },
    encode: (value) => (value === "none" ? null : Number(value)),
  },
];
export const userRolesField: ActionField = {
  ...lookup("roleIds", "Assigned Roles", "/roles", (row) =>
    roleLabel(String(row.name)),
  ),
  loadOptions: getUserRoles,
  type: "multiselect",
  encode: (value) => value.split(",").map(Number),
};
