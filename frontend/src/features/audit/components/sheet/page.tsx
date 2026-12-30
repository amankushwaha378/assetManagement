import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { eventCode } from "../../lib/audit-format";
import type { AuditEvent } from "../../lib/audit.types";
import { AuditDetails } from "./details";

export function AuditEventDetails({ event, close, restoreFocus }: {
  event?: AuditEvent;
  close: () => void;
  restoreFocus: () => void;
}) {
  return (
    <Sheet open={Boolean(event)} onOpenChange={(open) => { if (!open) close(); }}>
      <SheetContent
        closeLabel="Close details"
        onCloseAutoFocus={(focusEvent) => {
          focusEvent.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle>Audit Event</SheetTitle>
          <SheetDescription>{event && eventCode(event.id)}</SheetDescription>
        </SheetHeader>
        <SheetBody>{event && <AuditDetails event={event} />}</SheetBody>
      </SheetContent>
    </Sheet>
  );
}
