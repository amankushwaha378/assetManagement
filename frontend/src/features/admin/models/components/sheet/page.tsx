import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { Model } from "../../lib/types";
import { ModelSheetActions } from "./actions";
import { ModelSheetDetails } from "./details";

export function ModelSheet({
  model,
  onClose,
  restoreFocus,
  onEdit,
  onDelete,
  deletePending,
}: {
  model: Model | undefined;
  onClose: () => void;
  restoreFocus: () => void;
  onEdit: (model: Model) => void;
  onDelete: (model: Model) => void;
  deletePending: boolean;
}) {
  return (
    <Sheet
      open={model !== undefined}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close model details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle>Model Details</SheetTitle>
          <SheetDescription>{model?.modelName}</SheetDescription>
        </SheetHeader>
        {model && (
          <>
            <SheetBody>
              <ModelSheetDetails model={model} />
            </SheetBody>
            <SheetFooter>
              <ModelSheetActions
                model={model}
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
