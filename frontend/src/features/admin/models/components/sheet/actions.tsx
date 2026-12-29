import { Button } from "@/components/ui/button";
import type { Model } from "../../lib/types";

export function ModelSheetActions({
  model,
  onClose,
  onEdit,
  onDelete,
  deletePending,
}: {
  model: Model;
  onClose: () => void;
  onEdit: (model: Model) => void;
  onDelete: (model: Model) => void;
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
        onClick={() => onEdit(model)}
      >
        Edit Model
      </Button>
      <Button
        size="sm"
        variant="destructive"
        disabled={deletePending}
        onClick={() => onDelete(model)}
      >
        Delete Model
      </Button>
    </>
  );
}
