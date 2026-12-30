import { useRef } from "react";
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
import { useReturnDetail } from "@/hooks/useReturns";
import { errorMessage } from "@/lib/api";
import { returnCode, ReturnStatus } from "../../lib/return-status";
import { ReturnStage } from "./components/actions";
import { ReturnContext } from "./components/details";
import { ReturnProgress } from "./components/progress";

export function ReturnSheet({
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
  const query = useReturnDetail(id);
  const record = query.data;
  const heading = useRef<HTMLHeadingElement>(null);
  const stageSection = useRef<HTMLElement>(null);
  const focusStage = () => stageSection.current?.focus();
  return (
    <Sheet
      open={id !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent
        className="responsive-workflow-dialog max-w-[36rem]"
        closeLabel="Close return details"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          heading.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader>
          <SheetTitle ref={heading} tabIndex={-1} className="outline-none">
            Return Details &amp; Inspection
          </SheetTitle>
          <SheetDescription className="flex flex-wrap items-center gap-2">
            <span className="dash-mono">
              {id === null ? "Return record" : returnCode(id)}
            </span>
            {record && <ReturnStatus status={record.status} />}
          </SheetDescription>
        </SheetHeader>
        <SheetBody className="@container/return-details">
          {query.isPending && <Skeleton className="h-48" />}
          {query.isError && (
            <ErrorState
              message={errorMessage(query.error)}
              retry={() => void query.refetch()}
            />
          )}
          {record?.assignment.asset && !query.isError && (
            <>
              <ReturnContext key={record.id} record={record} />
              {record.status !== "CANCELLED" && (
                <ReturnProgress status={record.status} />
              )}
              <section
                ref={stageSection}
                tabIndex={-1}
                aria-label="Current return stage"
                className="min-w-0 rounded-lg outline-none"
              >
                <ReturnStage record={record} user={user} close={close} focusStage={focusStage} />
              </section>
            </>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
