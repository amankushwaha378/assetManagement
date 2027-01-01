import { z } from "zod";
import { dateWithTodayLimit } from "@/lib/calendar-date";
import type { License } from "./licenses.types";

const nonnegativeNumber = z.string().trim().refine(
  (value) => Number.isFinite(Number(value)) && Number(value) >= 0,
  "Enter a nonnegative number.",
);

function licenseDate(label: string, savedDate?: string | null) {
  const date = dateWithTodayLimit(label, "min");
  return z.string().trim().superRefine((value, context) => {
    if (!value || value === savedDate) return;
    const result = date.safeParse(value);
    if (!result.success) {
      context.addIssue({ code: "custom", message: result.error.issues[0].message });
    }
  });
}

export function licenseSchema(license?: License) {
  return z.object({
    name: z.string().trim()
      .min(1, "Software Name is required.")
      .min(2, "Enter at least 2 characters.")
      .max(255, "Enter at most 255 characters."),
    vendor: z.string().trim()
      .min(1, "Vendor is required.")
      .min(2, "Enter at least 2 characters.")
      .max(255, "Enter at most 255 characters."),
    licenseKey: z.string().superRefine((value, context) => {
      if (!value && !license) {
        context.addIssue({ code: "custom", message: "License Key is required." });
      } else if (value && value.length < 4) {
        context.addIssue({ code: "custom", message: "Enter at least 4 characters." });
      }
    }),
    totalSeats: z.string().trim().min(1, "Total Seats is required.").pipe(nonnegativeNumber),
    purchaseDate: licenseDate("Purchase Date", license?.purchaseDate),
    expiryDate: licenseDate("Expiry Date", license?.expiryDate),
    cost: nonnegativeNumber,
  });
}

export type LicenseFormValues = z.infer<ReturnType<typeof licenseSchema>>;

export const assignSeatSchema = z.object({
  userId: z.string().trim().min(1, "Active Employee is required."),
});
