import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function AdminDetails({
  title,
  recordName,
  close,
  restoreFocus,
  children,
  actions,
}: {
  title: string;
  recordName?: string;
  close: () => void;
  restoreFocus: () => void;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <Dialog
      open={recordName !== undefined}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        className="max-w-[34rem]"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{recordName}</DialogDescription>
        </DialogHeader>
        {recordName !== undefined && (
          <>
            {children}
            <DialogFooter>
              <DialogClose asChild>
                <Button size="sm" variant="outline">
                  Close
                </Button>
              </DialogClose>
              {actions}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
