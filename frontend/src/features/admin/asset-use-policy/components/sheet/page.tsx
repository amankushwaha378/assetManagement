import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { ReceiptPolicy } from "../../lib/types";

import { PolicyVersionActions } from "./actions";
import { PolicyVersionDetails } from "./details";

export function PolicyVersionSheet({ version, policy, error, retry, onClose, restoreFocus }: {
  version: number | null;
  policy?: ReceiptPolicy;
  error: unknown;
  retry: () => void;
  onClose: () => void;
  restoreFocus: () => void;
}) {
  return (
    <Sheet open={version !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent
        closeLabel="Close policy version"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle>Asset Use Policy</SheetTitle>
          <SheetDescription>{version === null ? undefined : `Version ${version}`}</SheetDescription>
        </SheetHeader>
        <SheetBody>
          <PolicyVersionDetails policy={policy} error={error} retry={retry} />
        </SheetBody>
        <SheetFooter><PolicyVersionActions onClose={onClose} /></SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
