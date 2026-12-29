import { Button } from "@/components/ui/button";
import type { Department } from "../../lib/types";

export function DepartmentSheetActions({
  department,
  onClose,
  onEdit,
  onDelete,
  deletePending,
}: {
  department: Department;
  onClose: () => void;
  onEdit: (department: Department) => void;
  onDelete: (department: Department) => void;
  deletePending: boolean;
}) {
  return (
    <>
      <Button size="sm" variant="outline" onClick={onClose}>
        Close
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => onEdit(department)}
      >
        Edit Department
      </Button>
      <Button
        size="sm"
        variant="destructive"
        disabled={deletePending}
        onClick={() => onDelete(department)}
      >
        Remove Department
      </Button>
    </>
  );
}
