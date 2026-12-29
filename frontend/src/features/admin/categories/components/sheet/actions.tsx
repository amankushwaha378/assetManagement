import { Button } from "@/components/ui/button";
import type { Category } from "../../lib/types";

export function CategorySheetActions({
  category,
  onClose,
  onEdit,
  onDelete,
  deletePending,
}: {
  category: Category;
  onClose: () => void;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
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
        onClick={() => onEdit(category)}
      >
        Edit Category
      </Button>
      <Button
        size="sm"
        variant="destructive"
        disabled={deletePending}
        onClick={() => onDelete(category)}
      >
        Delete Category
      </Button>
    </>
  );
}
