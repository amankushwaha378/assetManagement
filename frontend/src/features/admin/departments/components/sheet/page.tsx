import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { Department } from "../../lib/types";
import { DepartmentSheetActions } from "./actions";
import { DepartmentSheetDetails } from "./details";

export function DepartmentSheet({
  department,
  onClose,
  restoreFocus,
  onEdit,
  onDelete,
  deletePending,
}: {
  department: Department | undefined;
  onClose: () => void;
  restoreFocus: () => void;
  onEdit: (department: Department) => void;
  onDelete: (department: Department) => void;
  deletePending: boolean;
}) {
  return (
    <Sheet
      open={department !== undefined}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close department details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle>Department Details</SheetTitle>
          <SheetDescription>{department?.name}</SheetDescription>
        </SheetHeader>
        {department && (
          <>
            <SheetBody>
              <DepartmentSheetDetails department={department} />
            </SheetBody>
            <SheetFooter>
              <DepartmentSheetActions
                department={department}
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
