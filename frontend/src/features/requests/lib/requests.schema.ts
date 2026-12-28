import { z } from "zod";
import { dateWithTodayLimit } from "@/lib/calendar-date";

export const requestFormSchema = z.object({
  categoryId: z.string().min(1, "Select an asset category."),
  modelId: z.string(),
  specifications: z.string().trim().max(1000),
  reason: z.string().trim().min(5, "Enter at least 5 characters.").max(1000),
});

export const fulfillmentSchema = z.object({
  assetId: z.string().min(1, "Select an available asset."),
  expectedReturnDate: z.union([
    z.literal(""),
    dateWithTodayLimit("Expected return date", "min"),
  ]),
});

export const cancellationSchema = z.object({
  reason: z.string().trim().min(1, "Cancellation Reason is required.")
    .max(1000, "Enter at most 1000 characters."),
});

export type RequestFormValues = z.infer<typeof requestFormSchema>;
export type FulfillmentValues = z.infer<typeof fulfillmentSchema>;
