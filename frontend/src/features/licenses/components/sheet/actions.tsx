import { MoreHorizontal, Pencil } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { License, LicenseDetail } from "../../lib/licenses.types";
import { AssignSeat, EditLicense } from "../form-dialog";

export function LicenseSheetActions({
  license,
  assignmentLicense,
  expired,
  editing,
  onEdit,
  setEditing,
  closeDrawer,
}: {
  license: License;
  assignmentLicense?: LicenseDetail;
  expired: boolean;
  editing: boolean;
  onEdit: () => void;
  setEditing: (editing: boolean) => void;
  closeDrawer: () => void;
}) {
  const optionsButton = useRef<HTMLButtonElement>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!expired && assignmentLicense && (
        <AssignSeat license={assignmentLicense} onSaved={closeDrawer} />
      )}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            ref={optionsButton}
            type="button"
            variant="outline"
            size="icon"
            className="pointer-coarse:size-11"
            aria-label="More license actions"
            title="More license actions"
          >
            <MoreHorizontal aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          onCloseAutoFocus={(event) => {
            if (editing) event.preventDefault();
          }}
        >
          <DropdownMenuItem
            onSelect={onEdit}
          >
            <Pencil aria-hidden="true" />
            Edit License
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <EditLicense
        license={license}
        onSaved={closeDrawer}
        control={{ open: editing, onOpenChange: setEditing }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          optionsButton.current?.focus();
        }}
      />
    </div>
  );
}
