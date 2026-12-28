import { z } from "zod";
import { dateWithTodayLimit } from "@/lib/calendar-date";
import { assetConditions } from "@/lib/asset-records";

export const initialStatuses = ["AVAILABLE", "UNDER_REPAIR"] as const;
export const identity = z
  .string()
  .trim()
  .min(3, "Enter at least 3 characters.")
  .max(100, "Enter at most 100 characters.");
const dateField = z.union([z.literal(""), z.iso.date()]);
export const registration = z.object({
  assetTag: identity,
  serialNumber: identity,
  categoryId: z.string().min(1, "Choose an asset category."),
  modelId: z.string().min(1, "Choose an asset model."),
  departmentId: z.string(),
  condition: z.enum(assetConditions),
  status: z.enum(initialStatuses),
  purchaseDate: z.union([
    z.literal(""),
    dateWithTodayLimit("Purchase date", "max"),
  ]),
  warrantyExpiry: dateField,
  purchaseCost: z
    .string()
    .refine(
      (cost) =>
        cost === "" || (Number.isFinite(Number(cost)) && Number(cost) >= 0),
      "Enter a nonnegative amount.",
    ),
});
export const inventoryRegistration = registration.extend({
  departmentId: z.string().min(1, "Choose a department."),
});
export type Registration = z.infer<typeof registration>;
