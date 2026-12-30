import { useRef, useState } from "react";
import { CircleX, ClipboardCheck, MoreVertical, PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { User } from "@/shared/auth/lib/auth.types";
import { UnavailableRowAction } from "@/shared/record-row-menu";
import { isOpen, returnCode } from "../lib/return-status";
import type { ReturnConfirmationAction, ReturnRow } from "../lib/returns.types";
import { ReturnConfirmation } from "./confirmation";
import { ReturnInspectionDialog } from "./form-dialog";

export function ReturnRowActions({
  row,
  user,
  fallbackFocus,
}: {
  row: ReturnRow;
  user: User;
  fallbackFocus: () => void;
}) {
  const [action, setAction] = useState<
    ReturnConfirmationAction | "inspect" | null
  >(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  function restoreFocus() {
    if (menuButton.current?.isConnected && !menuButton.current.disabled) {
      menuButton.current.focus();
    } else {
      const detailsButton = document.getElementById(`return-detail-${row.id}`);
      if (detailsButton) detailsButton.focus();
      else fallbackFocus();
    }
  }

  return (
    <>
      {isOpen(row.status) && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              ref={menuButton}
              type="button"
              variant="outline"
              size="icon-sm"
              className="size-7 rounded-sm bg-[var(--dash-raised)] pointer-coarse:size-11"
              aria-label={`Actions for ${returnCode(row.id)}`}
            >
              <MoreVertical aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="min-w-56"
            onCloseAutoFocus={(event) => {
              if (action) event.preventDefault();
            }}
          >
            {row.status === "INITIATED" && (
              <>
                <DropdownMenuItem onSelect={() => setAction("receive")}>
                  <PackageCheck aria-hidden="true" />
                  Confirm Physical Receipt
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => setAction("cancel")}
                >
                  <CircleX aria-hidden="true" />
                  Cancel Return
                </DropdownMenuItem>
              </>
            )}
            {(row.status === "RECEIVED" || row.status === "INSPECTED") && (
              <DropdownMenuItem onSelect={() => setAction("inspect")}>
                <ClipboardCheck aria-hidden="true" />
                {row.status === "RECEIVED" ? "Inspect Asset" : "Edit Inspection"}
              </DropdownMenuItem>
            )}
            {row.status === "INITIATED" && (
              <UnavailableRowAction
                label="Inspect Asset"
                icon={ClipboardCheck}
                reason="Confirm physical receipt first."
              />
            )}
            {row.status === "RECEIVED" && (
              <UnavailableRowAction
                label="Complete Return"
                icon={PackageCheck}
                reason="Save the inspection first."
              />
            )}
            {row.status === "INSPECTED" && (
              <DropdownMenuItem onSelect={() => setAction("complete")}>
                <PackageCheck aria-hidden="true" />
                Complete Return
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {action === "inspect" ? (
        <ReturnInspectionDialog
          id={row.id}
          user={user}
          close={() => setAction(null)}
          restoreFocus={restoreFocus}
        />
      ) : (
        action && (
          <ReturnConfirmation
            id={row.id}
            action={action}
            restoreFocus={restoreFocus}
            control={{
              open: true,
              onOpenChange: (open) => {
                if (!open) setAction(null);
              },
            }}
          />
        )
      )}
    </>
  );
}
