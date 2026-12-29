import { nameOf, stamp } from "@/lib/record-format";
import type { Department } from "../../lib/types";
import { DetailSection } from "@/shared/asset-ui";
import { UserProfileLink } from "@/shared/user-profile-link";

export function DepartmentSheetDetails({
  department,
}: {
  department: Department;
}) {
  return (
    <DetailSection
      title="Department Information"
      fields={[
        { label: "Department Name", value: department.name },
        { label: "Description", value: department.description || "—" },
        {
          label: "Department Manager",
          value: (
            <UserProfileLink
              userId={department.managerId}
              label={nameOf(department.manager)}
            />
          ),
        },
        {
          label: "Active Employees",
          value: String(department.memberCount),
        },
        {
          label: "Created Date",
          value: stamp(department.createdAt),
        },
      ]}
    />
  );
}
