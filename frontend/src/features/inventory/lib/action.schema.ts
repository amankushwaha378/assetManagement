import { z } from "zod";
import { dateWithTodayLimit } from "@/lib/calendar-date";

export const inventoryActionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("assign"),
    assignedTo: z.string().regex(/^[1-9]\d*$/, "Select an employee."),
    assignmentReason: z.string().trim().min(1, "Enter an assignment reason.").max(500),
    expectedReturnDate: z.union([z.literal(""), dateWithTodayLimit("Expected return date", "min")]),
  }),
  z.object({
    kind: z.literal("transfer"),
    toDepartmentId: z.string().regex(/^[1-9]\d*$/, "Select a destination department."),
    transferReason: z.string().trim().min(5, "Enter at least 5 characters.").max(1000),
  }),
  z.object({
    kind: z.literal("maintenance"),
    maintenanceType: z.enum(["CORRECTIVE", "PREVENTIVE"], { error: "Select a maintenance type." }),
    technicianId: z.union([z.literal(""), z.string().regex(/^[1-9]\d*$/, "Select a technician.")]).optional(),
    description: z.string().trim().min(5, "Enter at least 5 characters.").max(1000),
    cost: z.string().trim().refine((value) => value === "" || (
      Number.isFinite(Number(value)) && Number(value) >= 0
    ), "Enter a nonnegative amount."),
  }),
  z.object({
    kind: z.literal("retire"),
    retirementNotes: z.string().trim().max(1000),
  }),
]);

export type InventoryActionValues = z.infer<typeof inventoryActionSchema>;

