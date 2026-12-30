import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, LockKeyhole } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { RequiredMark } from "@/components/forms/required-mark";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Receipt } from "@/features/assignments/lib/assignments.types";
import { signatureSchema, type SignatureFormValues } from "../lib/signature.schema";

export function ReceiptSignature({
  receipt,
  signing,
  signError,
  onSign,
}: {
  receipt: Receipt;
  signing: boolean;
  signError?: string;
  onSign: (values: SignatureFormValues) => void;
}) {
  const form = useForm<SignatureFormValues>({
    resolver: zodResolver(signatureSchema),
    defaultValues: { name: "", accepted: false },
  });
  const acceptanceError = form.formState.errors.accepted?.message;
  const nameError = form.formState.errors.name?.message;
  const signed = Boolean(receipt.signedAt);

  return (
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
            onSubmit={form.handleSubmit(onSign)}
          >
            <div className="grid gap-2">
              <label className="flex min-h-11 min-w-0 cursor-pointer items-start gap-2 rounded-lg border bg-muted/40 px-2.5 py-2 text-sm leading-5 xl:gap-3 xl:px-3.5 xl:py-3">
                <input
                  type="checkbox"
                  required
                  className="mt-1 size-4 shrink-0 accent-primary"
                  disabled={signing}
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
                disabled={signing}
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
            {signError && (
              <p
                role="alert"
                className="text-sm text-destructive wrap-anywhere"
              >
                {signError}
              </p>
            )}
            <Button
              type="submit"
              variant="default"
              className="h-9 w-full pointer-coarse:h-11 xl:h-12"
              disabled={signing}
            >
              {signing ? "Signing…" : "Sign receipt"}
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
  );
}
