import { z } from "zod";
import { dateWithTodayLimit } from "@/lib/calendar-date";

export const assignmentSchema = z
  .object({
    assetId: z.string().min(1, "Select an available asset."),
    assignedTo: z.string().min(1, "Select an employee."),
    expectedReturnDate: z.union([
      z.literal(""),
      dateWithTodayLimit("Expected return date", "min"),
    ]),
    requestId: z.string(),
    assignmentReason: z.string().trim().max(500),
  })
  .refine(
    (values) =>
      values.requestId !== "direct" || values.assignmentReason.length > 0,
    {
      path: ["assignmentReason"],
      message: "Enter a reason for the direct assignment.",
    },
  );

export type AssignmentFormValues = z.infer<typeof assignmentSchema>;
