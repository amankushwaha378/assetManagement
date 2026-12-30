import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { WorkflowStatus, modelOf } from "@/shared/workflow-ui";
import type { Transfer } from "../../lib/transfers.types";
import { TransferSheetActions } from "./actions";
import { TransferDetails } from "./details";

export function TransferSheet({
  transfer,
  close,
  restoreFocus,
}: {
  transfer: Transfer | undefined;
  close: () => void;
  restoreFocus: () => void;
}) {
  return (
    <Sheet
      open={Boolean(transfer)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog @container/transfer-sheet"
        closeLabel="Close transfer details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          {transfer && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-medium text-primary">
                TRF-{transfer.id}
              </span>
              <WorkflowStatus status={transfer.status} />
            </div>
          )}
          <SheetTitle>Transfer Details</SheetTitle>
          <SheetDescription>
            {transfer ? modelOf(transfer.asset) : "Inventory movement"}
          </SheetDescription>
        </SheetHeader>
        {transfer && (
          <SheetBody className="@container/transfer-details">
            <TransferDetails transfer={transfer} />
          </SheetBody>
        )}
        {transfer?.status === "PENDING" && (
          <SheetFooter className="@max-xs/transfer-sheet:grid @max-xs/transfer-sheet:grid-cols-2">
            <TransferSheetActions transfer={transfer} close={close} />
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
