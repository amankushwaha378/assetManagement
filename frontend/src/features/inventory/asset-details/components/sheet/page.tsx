import type { ReactNode } from "react";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export function LifecycleSheet({ group, assetTag, close, restoreFocus }: {
  group?: { label: string; content: ReactNode };
  assetTag: string;
  close: () => void;
  restoreFocus: () => void;
}) {
  return (
    <Sheet open={group !== undefined} onOpenChange={(open) => { if (!open) close(); }}>
      <SheetContent closeLabel="Close details" onCloseAutoFocus={(event) => {
        event.preventDefault();
        restoreFocus();
      }}>
        <SheetHeader>
          <SheetTitle>{group?.label}</SheetTitle>
          <SheetDescription>{assetTag}</SheetDescription>
        </SheetHeader>
        <SheetBody>{group?.content}</SheetBody>
      </SheetContent>
    </Sheet>
  );
}
