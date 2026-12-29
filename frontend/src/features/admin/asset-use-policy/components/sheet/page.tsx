import { ErrorState } from "@/components/common/feedback";
import { Button } from "@/components/ui/button";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api";
import { shortDate } from "@/lib/record-format";
import type { ReceiptPolicy } from "../../lib/types";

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
          {policy ? (
            <section aria-label="Published policy text" className="grid min-w-0 gap-3 rounded-lg border bg-muted/25 p-4">
              <p className="text-xs text-muted-foreground">
                Published <time dateTime={policy.publishedAt}>{shortDate(policy.publishedAt)}</time>
              </p>
              <p className="wrap-anywhere whitespace-pre-wrap text-sm leading-6">{policy.policyText}</p>
            </section>
          ) : error ? (
            <ErrorState message={errorMessage(error)} retry={retry} />
          ) : (
            <Skeleton className="h-24 w-full" aria-label="Loading policy version" />
          )}
        </SheetBody>
        <SheetFooter><Button type="button" size="sm" variant="outline" onClick={onClose}>Close</Button></SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
