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
import { RecordDetails } from "@/shared/record-details";

export function AdminDetails({
  title,
  recordName,
  close,
  restoreFocus,
  children,
  actions,
  sheet = false,
}: {
  title: string;
  recordName?: string;
  close: () => void;
  restoreFocus: () => void;
  children: ReactNode;
  actions?: ReactNode;
  sheet?: boolean;
}) {
  if (sheet) {
    return (
      <RecordDetails
        title={recordName === undefined ? undefined : title}
        description={recordName}
        close={close}
        restoreFocus={restoreFocus}
        actions={actions}
      >
        {children}
      </RecordDetails>
    );
  }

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
