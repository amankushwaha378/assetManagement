import { useRef, useState } from "react";
import { MoreVertical, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AssignmentReturnAction } from "@/features/returns/components/form-dialog";
import { UnavailableRowAction } from "@/shared/record-row-menu";
import { assignmentCode } from "../lib/assignments.format";
import type { AssignmentRow } from "../lib/assignments.types";

export function AssignmentRowActions({ row }: { row: AssignmentRow }) {
  const [returnOpen, setReturnOpen] = useState(false);
  const openingReturn = useRef(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const canShowReturnMenu =
    !row.returnedAt && !row.lossReportId && row.assetStatus !== "LOST";

  return (
    <>
      {canShowReturnMenu && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              ref={menuButton}
              type="button"
              variant="outline"
              size="icon-sm"
              className="size-7 rounded-sm bg-[var(--dash-raised)] pointer-coarse:size-11"
              aria-label={`Actions for ${assignmentCode(row.id)}`}
            >
              <MoreVertical aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="min-w-52"
            onCloseAutoFocus={(event) => {
              if (openingReturn.current) {
                event.preventDefault();
                openingReturn.current = false;
              }
            }}
          >
            {row.hasPendingReturn ? (
              <UnavailableRowAction
                label="Initiate Return"
                icon={RotateCcw}
                reason="A return is already in progress."
              />
            ) : (
              <DropdownMenuItem
                className="text-[var(--dash-available)] focus:text-[var(--dash-available)] [&_svg]:text-current"
                onSelect={() => {
                  openingReturn.current = true;
                  setReturnOpen(true);
                }}
              >
                <RotateCcw aria-hidden="true" />
                Initiate Return
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {(canShowReturnMenu || returnOpen) && (
        <AssignmentReturnAction
          assignmentId={row.id}
          trigger={null}
          control={{ open: returnOpen, onOpenChange: setReturnOpen }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (menuButton.current?.isConnected && !menuButton.current.disabled)
              menuButton.current.focus();
            else {
              const detail = document.getElementById(`assignment-detail-${row.id}`);
              (detail ?? document.getElementById("stitch-main"))?.focus();
            }
          }}
        />
      )}
    </>
  );
}
