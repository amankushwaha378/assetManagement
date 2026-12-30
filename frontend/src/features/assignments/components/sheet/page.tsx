import { ErrorState } from "@/components/common/feedback";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { User } from "@/shared/auth/lib/auth.types";
import { useAssignmentDetail } from "@/hooks/useAssignments";
import { errorMessage } from "@/lib/api";
import { assignmentCode } from "../../lib/assignments.format";
import { AssignmentSheetActions } from "./actions";
import { AssignmentDetails } from "./details";

export function AssignmentSheet({
  id,
  user,
  close,
  restoreFocus,
}: {
  id: number | null;
  user: User;
  close: () => void;
  restoreFocus: () => void;
}) {
  const detail = useAssignmentDetail(id);
  const record = detail.data;
  return (
    <Sheet
      open={id !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog"
        closeLabel="Close assignment details"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle>Assignment Details</SheetTitle>
          <SheetDescription className="dash-mono">
            {id === null ? "Custody record" : assignmentCode(id)}
          </SheetDescription>
        </SheetHeader>
        <SheetBody className="@container/assignment-details">
          {detail.isPending && (
            <div
              className="grid gap-3"
              role="status"
              aria-label="Loading assignment details"
            >
              <Skeleton className="h-24" />
              <Skeleton className="h-40" />
              <Skeleton className="h-24" />
            </div>
          )}
          {detail.isError && (
            <ErrorState
              message={errorMessage(detail.error)}
              retry={() => void detail.refetch()}
            />
          )}
          {record && !detail.isError && <AssignmentDetails record={record} />}
        </SheetBody>
        {record && !detail.isError && (
          <AssignmentSheetActions record={record} user={user} close={close} />
        )}
      </SheetContent>
    </Sheet>
  );
}
