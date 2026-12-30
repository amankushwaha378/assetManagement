import { Card } from "@/components/ui/card";
import type { Receipt } from "@/features/assignments/lib/assignments.types";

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

export function ReceiptDetails({ receipt }: { receipt: Receipt }) {
  return (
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
  );
}
