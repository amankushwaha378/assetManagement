import { z } from "zod";
import { dateWithTodayLimit } from "@/common/utils/calendar-date.util";

const purchaseDate = dateWithTodayLimit("Purchase date", "min").optional();
const expiryDate = dateWithTodayLimit("Expiry date", "min").optional();

export const createLicenseSchema = z.object({
  name: z
    .string()
    .min(2, "Software name must be at least 2 characters")
    .max(255),
  vendor: z.string().min(2, "Vendor must be at least 2 characters").max(255),
  licenseKey: z.string().min(4, "License key must be at least 4 characters"),
  totalSeats: z.coerce
    .number()
    .int()
    .positive("Total seats must be a positive integer"),
  purchaseDate,
  expiryDate,
  cost: z.coerce.number().min(0, "Cost cannot be negative").optional(),
});

export const updateLicenseSchema = z.object({
  name: z.string().min(2).max(255).optional(),
  vendor: z.string().min(2).max(255).optional(),
  licenseKey: z.string().min(4).optional(),
  totalSeats: z.coerce.number().int().positive().optional(),
  purchaseDate,
  expiryDate,
  cost: z.coerce.number().min(0).optional(),
});

export const assignLicenseSeatSchema = z.object({
  userId: z.coerce
    .number()
    .int("User ID must be a positive integer")
    .positive("User ID must be a positive integer"),
});

export const licenseDetailQuerySchema = z.object({
  includeRevoked: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

export const listLicensesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().optional(),
  vendor: z.string().optional(),
});

export type CreateLicenseInput = z.infer<typeof createLicenseSchema>;
export type UpdateLicenseInput = z.infer<typeof updateLicenseSchema>;
export type AssignLicenseSeatInput = z.infer<typeof assignLicenseSeatSchema>;
export type ListLicensesQuery = z.infer<typeof listLicensesQuerySchema>;
