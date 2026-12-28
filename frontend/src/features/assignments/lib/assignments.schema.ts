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

export const signatureSchema = z.object({
  name: z.string().trim().min(1, "Enter your full name.").max(240),
  accepted: z
    .boolean()
    .refine(Boolean, "Confirm receipt and accept the policy before signing."),
});

export type SignatureFormValues = z.infer<typeof signatureSchema>;
