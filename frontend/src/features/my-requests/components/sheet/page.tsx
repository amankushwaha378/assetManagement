import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { stamp, formatStatus } from "@/lib/record-format";
import { DashStatus } from "@/shared/stitch-status";
import { statusInfo } from "@/features/requests/lib/request-status";
import { requestCode, requestedModelName as modelName } from "@/features/requests/lib/requests.format";
import type { DetailsSelection } from "@/features/requests/lib/requests.types";

import { PersonalRequestActions } from "./actions";
import { PersonalRequestDetails } from "./details";

export function PersonalRequestDrawer({ row, close, returnFocus }: DetailsSelection) {
  return (
    <Sheet
      open={Boolean(row)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close request details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus();
        }}
      >
        {row && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-primary">
                  {requestCode(row.id)}
                </span>
                <DashStatus
                  label={formatStatus(row.status)}
                  tone={statusInfo[row.status].tone}
                />
              </div>
              <SheetTitle>
                {row.category.name} ·{" "}
                {row.model ? modelName(row.model) : "Any eligible model"}
              </SheetTitle>
              <SheetDescription>
                Submitted{" "}
                <time dateTime={row.createdAt}>{stamp(row.createdAt)}</time>
              </SheetDescription>
            </SheetHeader>
            <SheetBody>
              {row.status === "PENDING" && <PersonalRequestActions id={row.id} close={close} />}
              <PersonalRequestDetails row={row} />
            </SheetBody>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
