import { z } from "zod";
import { dateWithTodayLimit } from "@/lib/calendar-date";
import { assetConditions } from "@/lib/asset-records";

export const returnReasons = [
  "Hardware Upgrade",
  "Offboarding / Departure",
  "Malfunction / Repair",
  "Project Completion",
  "Lease Expiration",
];
export const returnIntakeSchema = z.object({
  assignmentId: z.string().min(1, "Select an active assignment."),
  reason: z.enum(returnReasons),
  expectedReturnDate: dateWithTodayLimit("Expected return date", "min"),
});
export type ReturnIntakeValues = z.infer<typeof returnIntakeSchema>;

export const inspectionSchema = z
  .object({
    inspectedCondition: z.enum(assetConditions),
    outcome: z.enum(["AVAILABLE", "UNDER_REPAIR", "DAMAGE"]),
    inspectionNotes: z.string().trim().max(1000),
  })
  .refine(
    ({ inspectedCondition, outcome }) =>
      outcome !== "AVAILABLE" ||
      (inspectedCondition !== "DAMAGED" &&
        inspectedCondition !== "NON_FUNCTIONAL"),
    {
      path: ["outcome"],
      message:
        "Choose Under Repair or Damage for a damaged or non-functional asset.",
    },
  );

export type InspectionInput = z.infer<typeof inspectionSchema>;

export function assignmentReturnSchema(reasonLabel: string, dateLabel: string) {
  return z.object({
    reason: z.string().trim()
      .min(1, reasonLabel + " is required.")
      .min(3, "Enter at least 3 characters.")
      .max(500, "Enter at most 500 characters."),
    expectedReturnDate: z.string().trim().superRefine((value, context) => {
      if (!value) return;
      const parsed = dateWithTodayLimit(dateLabel, "min").safeParse(value);
      if (!parsed.success) {
        context.addIssue({ code: "custom", message: parsed.error.issues[0].message });
      }
    }),
  });
}

export type AssignmentReturnValues = z.infer<ReturnType<typeof assignmentReturnSchema>>;
