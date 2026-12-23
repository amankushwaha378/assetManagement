import type { ReactNode } from "react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export function RecordDetails({
  title,
  description,
  close,
  restoreFocus,
  children,
  actions,
}: {
  title: string | undefined;
  description?: string;
  close: () => void;
  restoreFocus: () => void;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <Sheet
      open={title !== undefined}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        closeLabel="Close details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <SheetBody>{children}</SheetBody>
        {actions && <SheetFooter>{actions}</SheetFooter>}
      </SheetContent>
    </Sheet>
  );
}
