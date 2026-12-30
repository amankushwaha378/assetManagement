import type { User } from "@/shared/auth/lib/auth.types";
import type { ReturnDetail } from "../../../lib/returns.types";
import { ReturnConfirmation } from "../../confirmation";
import { InspectionFields, InspectionSummary } from "./inspection";

export function ReturnStage({
  record,
  user,
  close,
  focusStage,
}: {
  record: ReturnDetail;
  user: User;
  close: () => void;
  focusStage: () => void;
}) {
  return (
    <>
      {record.status === "INITIATED" && (
        <div className="dash-panel grid gap-4 p-4">
          <div className="grid gap-1">
            <h3 className="dash-title">
              Physical Receipt Confirmation
            </h3>
            <p className="text-xs text-muted-foreground">
              Confirm receipt when the asset arrives for inspection.
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <ReturnConfirmation
              id={record.id}
              action="cancel"
              restoreFocus={focusStage}
            />
            <ReturnConfirmation
              id={record.id}
              action="receive"
              restoreFocus={focusStage}
            />
          </div>
        </div>
      )}
      {(record.status === "RECEIVED" ||
        record.status === "INSPECTED") && (
        <InspectionFields
          key={record.id}
          record={record}
          user={user}
          close={close}
          onAdvance={focusStage}
        />
      )}
      {record.status === "COMPLETED" && (
        <div className="dash-panel @container/inspection grid gap-3 p-4">
          <h3 className="dash-title">Return Completed</h3>
          <InspectionSummary record={record} />
        </div>
      )}
      {record.status === "CANCELLED" && (
        <p className="dash-panel p-4 text-sm text-muted-foreground">
          Cancelled before physical receipt.
        </p>
      )}
    </>
  );
}
