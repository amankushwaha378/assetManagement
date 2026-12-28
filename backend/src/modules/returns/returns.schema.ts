import { z } from "zod";
import { dateWithTodayLimit } from "@/common/utils/calendar-date.util";
import { returnOutcomeEnum } from "@/db/schema/enums";

export const initiateReturnSchema = z.object({
  assignmentId: z.coerce.number().int().positive("Assignment ID is required"),
  reason: z
    .string()
    .trim()
    .min(3, "Return reason must be at least 3 characters")
    .max(500),
  expectedReturnDate: dateWithTodayLimit("Expected return date", "min")
    .optional()
    .nullable(),
});

export const inspectReturnSchema = z.object({
  inspectedCondition: z.enum(
    ["NEW", "GOOD", "FAIR", "DAMAGED", "NON_FUNCTIONAL"],
    {
      errorMap: () => ({ message: "Invalid asset condition grading" }),
    },
  ),
  inspectionNotes: z.string().max(1000).optional(),
  outcome: z.enum(returnOutcomeEnum.enumValues).default("AVAILABLE"),
});

export const listReturnsQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(10),
  status: z
    .enum(["INITIATED", "RECEIVED", "INSPECTED", "COMPLETED", "CANCELLED"])
    .optional(),
  assignmentId: z.coerce.number().int().positive().optional(),
  assetId: z.coerce.number().int().positive().optional(),
  initiatedBy: z.coerce.number().int().positive().optional(),
});

export type InitiateReturnInput = z.infer<typeof initiateReturnSchema>;
export type InspectReturnInput = z.infer<typeof inspectReturnSchema>;
export type ListReturnsQuery = z.infer<typeof listReturnsQuerySchema>;
