import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, CheckCircle2, LockKeyhole } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useLocation } from "react-router-dom";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { RequiredMark } from "@/components/forms/required-mark";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { api, errorMessage } from "@/lib/api";
import { ErrorState } from "@/components/common/feedback";
import { ThemeToggle } from "@/shared/theme";

interface Receipt {
  recipientName: string;
  assetName: string;
  assetTag: string;
  categoryName: string;
  serialNumber: string;
  policyVersion: number;
  policyText: string;
  acceptanceText: string;
  revision: string;
  signedName: string | null;
  signedAt: string | null;
}

const signatureSchema = z.object({
  name: z.string().trim().min(1, "Enter your full name.").max(240),
  accepted: z
    .boolean()
    .refine(Boolean, "Confirm receipt and accept the policy before signing."),
});

function policyParagraphs(text: string) {
  const paragraphs = text.trim().split(/\r?\n(?:[^\S\r\n]*\r?\n)+/);
  if (paragraphs.length > 1) return paragraphs;

  // Existing receipts store the default policy as one block. Break it at topic boundaries.
  return text
    .trim()
    .split(
      /(?<=provided for my work\.)\s+(?=I will take)|(?<=to IT promptly\.)\s+(?=I will return)/,
    );
}

export default function SignReceipt() {
  const { hash, search } = useLocation();
  const token = hash.slice(1);
  const id = Number(new URLSearchParams(search).get("assignment"));
  const valid = token
    ? /^[A-Za-z0-9_-]{43}$/.test(token)
    : Number.isSafeInteger(id) && id > 0;
  const client = useQueryClient();
  const receiptQuery = useQuery({
    queryKey: ["assignment-receipt", token || id],
    enabled: valid,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) =>
      (token
        ? api<Receipt>("/assignment-receipts/open", {
            method: "POST",
            body: { token },
            signal,
          })
        : api<Receipt>(`/assignments/${id}/receipt`, { signal })
      ).then(({ data }) => data),
  });
  const signature = useMutation({
    mutationFn: (
      values: z.infer<typeof signatureSchema> & { revision: string },
    ) =>
      (token
        ? api<Receipt>("/assignment-receipts/sign", {
            method: "POST",
            body: { ...values, token },
          })
        : api<Receipt>(`/assignments/${id}/receipt/sign`, {
            method: "POST",
            body: values,
          })
      ).then(({ data }) => data),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["assignments"] });
      void client.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
  const form = useForm<z.infer<typeof signatureSchema>>({
    resolver: zodResolver(signatureSchema),
    defaultValues: { name: "", accepted: false },
  });
  const receipt = signature.data ?? receiptQuery.data;
  const acceptanceError = form.formState.errors.accepted?.message;
  const nameError = form.formState.errors.name?.message;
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
              <Card className="card @container/equipment min-w-0 gap-0 py-0 @min-[58rem]/receipt:col-span-7">
                <section
                  aria-labelledby="receipt-equipment-title"
                  className="grid min-w-0 gap-3 p-3 sm:p-4 xl:gap-5 xl:p-7"
                >
                  <div className="grid gap-1 xl:gap-2">
                    <h2
                      id="receipt-equipment-title"
                      className="text-xs font-medium text-muted-foreground xl:text-sm"
                    >
                      Assigned equipment
                    </h2>
                    <p className="font-heading text-base leading-snug font-medium wrap-anywhere xl:text-lg">
                      {receipt.assetName}
                    </p>
                  </div>
                  <dl className="grid min-w-0 gap-x-3 gap-y-2 @min-[22rem]/equipment:grid-cols-2 @min-[32rem]/equipment:grid-cols-3 xl:gap-x-5 xl:gap-y-4">
                    {[
                      { label: "Category", value: receipt.categoryName },
                      {
                        label: "Asset tag",
                        value: receipt.assetTag,
                        mono: true,
                      },
                      {
                        label: "Serial number",
                        value: receipt.serialNumber,
                        mono: true,
                      },
                    ].map(({ label, value, mono }) => (
                      <div
                        key={label}
                        className="grid min-w-0 gap-0.5 @min-[22rem]/equipment:last:col-span-2 @min-[32rem]/equipment:last:col-span-1 xl:gap-1.5"
                      >
                        <dt className="text-xs text-muted-foreground xl:text-sm">
                          {label}
                        </dt>
                        <dd
                          className={
                            mono
                              ? "font-mono text-sm leading-5 wrap-anywhere"
                              : "text-sm leading-5 wrap-anywhere"
                          }
                        >
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
                <section
                  aria-labelledby="receipt-policy-title"
                  className="grid min-w-0 gap-2 border-t p-3 sm:p-4 xl:gap-3 xl:p-7"
                >
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2
                      id="receipt-policy-title"
                      className="font-heading text-base font-semibold"
                    >
                      Company asset use policy
                    </h2>
                    <span className="text-xs text-muted-foreground">
                      Version {receipt.policyVersion}
                    </span>
                  </div>
                  <div className="grid min-w-0 max-w-prose gap-2 text-sm leading-5 wrap-anywhere whitespace-pre-line xl:gap-3 xl:leading-6">
                    {policyParagraphs(receipt.policyText).map(
                      (paragraph, index) => (
                        <p key={index}>{paragraph}</p>
                      ),
                    )}
                  </div>
                </section>
              </Card>
              <Card className="card min-w-0 gap-0 py-0 @min-[58rem]/receipt:col-span-5">
                <section
                  aria-labelledby="receipt-signature-title"
                  className="grid min-w-0 gap-3 p-3 sm:p-4 xl:gap-5 xl:p-7"
                >
                  <h2
                    id="receipt-signature-title"
                    className="font-heading text-base font-semibold"
                  >
                    {signed ? "Signature" : "Confirm and sign"}
                  </h2>
                  {signed ? (
                    <div className="grid gap-4" role="status">
                      <p className="flex items-start gap-2.5 text-sm wrap-anywhere">
                        <CheckCircle2
                          className="mt-0.5 size-4 shrink-0 text-primary"
                          aria-hidden
                        />
                        Signed by {receipt.signedName}
                      </p>
                      <Button
                        asChild
                        variant="outline"
                        className="h-11 justify-self-start"
                      >
                        <Link to="/my/assets" replace>
                          Back to My Assets
                        </Link>
                      </Button>
                    </div>
                  ) : (
                    <form
                      noValidate
                      className="grid min-w-0 gap-3 xl:gap-5"
                      onSubmit={form.handleSubmit((values) =>
                        signature.mutate({
                          ...values,
                          revision: receipt.revision,
                        }),
                      )}
                    >
                      <div className="grid gap-2">
                        <label className="flex min-h-11 min-w-0 cursor-pointer items-start gap-2 rounded-lg border bg-muted/40 px-2.5 py-2 text-sm leading-5 xl:gap-3 xl:px-3.5 xl:py-3">
                          <input
                            type="checkbox"
                            required
                            className="mt-1 size-4 shrink-0 accent-primary"
                            disabled={signature.isPending}
                            aria-invalid={Boolean(acceptanceError)}
                            aria-describedby={
                              acceptanceError
                                ? "receipt-acceptance-error"
                                : undefined
                            }
                            {...form.register("accepted")}
                          />
                          <span className="min-w-0 wrap-anywhere">
                            {receipt.acceptanceText} <RequiredMark />
                          </span>
                        </label>
                        {acceptanceError && (
                          <p
                            id="receipt-acceptance-error"
                            role="alert"
                            className="text-sm text-destructive"
                          >
                            {acceptanceError}
                          </p>
                        )}
                      </div>
                      <div className="grid min-w-0 gap-1.5 xl:gap-2.5">
                        <Label htmlFor="receipt-name">
                          Type your full name to sign
                          <RequiredMark />
                        </Label>
                        <Input
                          id="receipt-name"
                          autoComplete="name"
                          required
                          disabled={signature.isPending}
                          className="h-9 pointer-coarse:h-11 xl:h-12"
                          aria-invalid={Boolean(nameError)}
                          aria-describedby={
                            nameError
                              ? "receipt-name-hint receipt-name-error"
                              : "receipt-name-hint"
                          }
                          {...form.register("name")}
                        />
                        <p
                          id="receipt-name-hint"
                          className="text-sm leading-5 wrap-anywhere text-muted-foreground"
                        >
                          As shown on the receipt · {receipt.recipientName}
                        </p>
                        {nameError && (
                          <p
                            id="receipt-name-error"
                            role="alert"
                            className="text-sm text-destructive"
                          >
                            {nameError}
                          </p>
                        )}
                      </div>
                      {signature.isError && (
                        <p
                          role="alert"
                          className="text-sm text-destructive wrap-anywhere"
                        >
                          {errorMessage(signature.error)}
                        </p>
                      )}
                      <Button
                        type="submit"
                        variant="default"
                        className="h-9 w-full pointer-coarse:h-11 xl:h-12"
                        disabled={signature.isPending}
                      >
                        {signature.isPending ? "Signing…" : "Sign receipt"}
                      </Button>
                    </form>
                  )}
                </section>
                {!signed && (
                  <footer className="grid gap-2 border-t p-3 sm:p-4 xl:gap-3 xl:px-7 xl:py-5">
                    <p className="text-xs leading-5 text-muted-foreground xl:text-sm xl:leading-6">
                      Contact IT before signing if any details are incorrect.
                    </p>
                    <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground xl:text-sm xl:leading-6">
                      <LockKeyhole
                        className="mt-1 size-4 shrink-0"
                        aria-hidden
                      />
                      Your name, signing time, connection IP address, and
                      browser information are recorded with your receipt.
                    </p>
                  </footer>
                )}
              </Card>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
