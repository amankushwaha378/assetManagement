import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { Category } from "../../lib/types";
import { CategorySheetActions } from "./actions";
import { CategorySheetDetails } from "./details";

export function CategorySheet({
  category,
  onClose,
  restoreFocus,
  onEdit,
  onDelete,
  deletePending,
}: {
  category: Category | undefined;
  onClose: () => void;
  restoreFocus: () => void;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
  deletePending: boolean;
}) {
  return (
    <Sheet
      open={category !== undefined}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close category details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle>Category Details</SheetTitle>
          <SheetDescription>{category?.name}</SheetDescription>
        </SheetHeader>
        {category && (
          <>
            <SheetBody>
              <CategorySheetDetails category={category} />
            </SheetBody>
            <SheetFooter>
              <CategorySheetActions
                category={category}
                onClose={onClose}
                onEdit={onEdit}
                onDelete={onDelete}
                deletePending={deletePending}
              />
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
