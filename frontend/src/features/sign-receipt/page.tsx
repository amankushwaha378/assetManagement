import { Box } from "lucide-react";
import { useLocation } from "react-router-dom";
import { ErrorState } from "@/components/common/feedback";
import { Skeleton } from "@/components/ui/skeleton";
import { useAssignmentReceipt, useSignAssignmentReceipt } from "@/hooks/useAssignments";
import { errorMessage } from "@/lib/api";
import { ThemeToggle } from "@/shared/theme";
import { ReceiptDetails } from "./components/details";
import { ReceiptSignature } from "./components/signature";

export default function SignReceiptPage() {
  const { hash, search } = useLocation();
  const token = hash.slice(1);
  const id = Number(new URLSearchParams(search).get("assignment"));
  const valid = token
    ? /^[A-Za-z0-9_-]{43}$/.test(token)
    : Number.isSafeInteger(id) && id > 0;
  const receiptQuery = useAssignmentReceipt(id, token, valid);
  const signature = useSignAssignmentReceipt(id, token);
  const receipt = signature.data ?? receiptQuery.data;
  const signed = Boolean(receipt?.signedAt);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <a
        href="#receipt-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("receipt-content")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-10 focus:rounded-md focus:bg-card focus:p-3 focus:outline-2 focus:outline-ring"
      >
        Skip to receipt
      </a>
      <header className="shrink-0 border-b bg-card">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-3 py-1 sm:px-4 xl:w-[calc(100%-3rem)] xl:px-0 xl:py-3 [&_button]:size-8 [&_button]:pointer-coarse:size-11">
          <div className="flex items-center gap-2.5 font-heading text-base font-semibold">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Box className="size-4" aria-hidden />
            </span>
            AssetFlow
          </div>
          <ThemeToggle />
        </div>
      </header>
      <main
        id="receipt-content"
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-py-3 focus:outline-none"
      >
        <div className="@container/receipt mx-auto grid w-full max-w-5xl gap-3 px-3 py-3 sm:px-4 xl:w-[calc(100%-3rem)] xl:gap-6 xl:px-0 xl:py-6">
          <header className="grid gap-1 xl:gap-2 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-300">
            <h1 className="font-heading text-xl leading-tight font-semibold tracking-tight xl:text-3xl">
              {signed ? "Receipt signed" : "Equipment receipt"}
            </h1>
            <p className="max-w-prose text-[13px] leading-5 wrap-anywhere text-muted-foreground xl:text-sm xl:leading-6">
              {signed ? (
                "Your receipt was recorded."
              ) : (
                <>
                  {receipt && `Hi ${receipt.recipientName}. `}Check the
                  equipment and read the policy before signing.
                </>
              )}
            </p>
          </header>
          {!valid ? (
            <ErrorState message="Choose an assignment from My Assets to open its receipt." />
          ) : receiptQuery.isPending && !receipt ? (
            <Skeleton className="h-56" aria-label="Loading receipt" />
          ) : receiptQuery.isError && !receipt ? (
            <ErrorState message={errorMessage(receiptQuery.error)} />
          ) : null}
          {receipt && (
            <div className="grid min-w-0 items-start gap-3 @min-[58rem]/receipt:grid-cols-12 xl:gap-6">
              <ReceiptDetails receipt={receipt} />
              <ReceiptSignature
                receipt={receipt}
                signing={signature.isPending}
                signError={signature.isError ? errorMessage(signature.error) : undefined}
                onSign={(values) =>
                  signature.mutate({ ...values, revision: receipt.revision })
                }
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
