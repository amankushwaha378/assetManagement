import { ErrorState } from "@/components/common/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/api";
import { shortDate } from "@/lib/record-format";
import type { ReceiptPolicy } from "../../lib/types";

export function PolicyVersionDetails({ policy, error, retry }: {
  policy?: ReceiptPolicy;
  error: unknown;
  retry: () => void;
}) {
  return (
    <>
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
    </>
  );
}
