import { roleLabel } from "@/features/accounts/components/account-display";
import { lookup, type ActionField } from "@/shared/record-action";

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
    emptyOption: { value: "none", label: "No department" },
    encode: (value) => (value === "none" ? null : Number(value)),
  },
];
export const userRolesField: ActionField = {
  ...lookup("roleIds", "Assigned Roles", "/roles", (row) =>
    roleLabel(String(row.name)),
  ),
  type: "multiselect",
  encode: (value) => value.split(",").map(Number),
};
