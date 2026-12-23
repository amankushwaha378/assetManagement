import { z } from "zod";

export const createMaintenanceTaskSchema = z.object({
  assetId: z.coerce
    .number()
    .int("Asset ID must be a positive integer")
    .positive("Asset ID must be a positive integer"),
  damageReportId: z.coerce.number().int().positive().optional(),
  technicianId: z.coerce.number().int().positive().optional(),
  maintenanceType: z.enum(["CORRECTIVE", "PREVENTIVE"], {
    errorMap: () => ({
      message: "Maintenance type must be 'CORRECTIVE' or 'PREVENTIVE'",
    }),
  }),
  description: z
    .string()
    .trim()
    .min(5, "Description must be at least 5 characters")
    .max(1000, "Description cannot exceed 1000 characters"),
  cost: z.coerce
    .number()
    .min(0, "Cost cannot be negative")
    .optional()
    .default(0),
});

export const updateMaintenanceTaskSchema = z.object({
  status: z
    .enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"])
    .optional(),
  technicianId: z.coerce.number().int().positive().nullable().optional(),
  cost: z.coerce.number().min(0, "Cost cannot be negative").optional(),
  completionNotes: z
    .string()
    .min(3, "Completion notes must be at least 3 characters")
    .max(1000)
    .optional(),
  resultingCondition: z
    .enum(["NEW", "GOOD", "FAIR", "DAMAGED", "NON_FUNCTIONAL"])
    .optional(),
});

export const listMaintenanceTasksQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  status: z
    .enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"])
    .optional(),
  maintenanceType: z.enum(["CORRECTIVE", "PREVENTIVE"]).optional(),
  technicianId: z.coerce.number().int().positive().optional(),
  assetId: z.coerce.number().int().positive().optional(),
});

export type CreateMaintenanceTaskInput = z.infer<
  typeof createMaintenanceTaskSchema
>;
export type UpdateMaintenanceTaskInput = z.infer<
  typeof updateMaintenanceTaskSchema
>;
export type ListMaintenanceTasksQuery = z.infer<
  typeof listMaintenanceTasksQuerySchema
>;
