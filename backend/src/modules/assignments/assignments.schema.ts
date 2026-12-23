import { z } from "zod";
import { dateWithTodayLimit } from "@/common/utils/calendar-date.util";

export const createAssignmentSchema = z
  .object({
    assetId: z.coerce.number().int().positive("Asset ID is required"),
    assignedTo: z.coerce
      .number()
      .int()
      .positive("Assignee user ID is required"),
    requestId: z.coerce.number().int().positive().optional().nullable(),
    assignmentReason: z.string().trim().max(500).optional(),
    expectedReturnDate: dateWithTodayLimit("Expected return date", "min")
      .optional()
      .nullable(),
  })
  .refine((input) => input.requestId || input.assignmentReason, {
    path: ["assignmentReason"],
    message: "A reason is required for direct assignments",
  });

export const listAssignmentsQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(10),
  assetId: z.coerce.number().int().positive().optional(),
  assignedTo: z.coerce.number().int().positive().optional(),
  activeOnly: z
    .enum(["true", "false"])
    .transform((val) => val === "true")
    .optional(),
  receiptConfirmed: z
    .enum(["true", "false"])
    .transform((val) => val === "true")
    .optional(),
});

export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;
export type ListAssignmentsQuery = z.infer<typeof listAssignmentsQuerySchema>;
