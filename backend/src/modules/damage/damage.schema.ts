import { z } from "zod";
import { dateWithTodayLimit } from "@/common/utils/calendar-date.util";
import { assetConditionEnum } from "@/db/schema/enums";

const maintenanceType = z.enum(["CORRECTIVE", "PREVENTIVE"]);

export const createDamageReportSchema = z.object({
  assetId: z.coerce
    .number()
    .int()
    .positive("Asset ID must be a positive number"),
  reportType: z.enum(["DAMAGE", "LOSS"], {
    errorMap: () => ({
      message: "Report type must be either 'DAMAGE' or 'LOSS'",
    }),
  }),
  maintenanceType: maintenanceType.default("CORRECTIVE"),
  description: z
    .string()
    .trim()
    .min(5, "Description must be at least 5 characters")
    .max(1000, "Description cannot exceed 1000 characters"),
  incidentDate: dateWithTodayLimit("Incident date", "max"),
});

export const reviewDamageReportSchema = z.object({
  status: z.enum(["UNDER_REVIEW", "RESOLVED", "REJECTED"], {
    errorMap: () => ({
      message: "Status must be 'UNDER_REVIEW', 'RESOLVED', or 'REJECTED'",
    }),
  }),
  resolution: z
    .string()
    .min(3, "Resolution notes must be at least 3 characters")
    .max(1000, "Resolution notes cannot exceed 1000 characters"),
  createMaintenanceTask: z.boolean().optional().default(false),
  maintenanceType: maintenanceType.optional(),
  technicianId: z.coerce.number().int().positive().optional(),
  verifiedCondition: z.enum(assetConditionEnum.enumValues).optional(),
});

export const listDamageReportsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  status: z
    .enum(["PENDING", "UNDER_REVIEW", "RESOLVED", "REJECTED"])
    .optional(),
  reportType: z.enum(["DAMAGE", "LOSS"]).optional(),
  assetId: z.coerce.number().int().positive().optional(),
});

export type CreateDamageReportInput = z.infer<typeof createDamageReportSchema>;
export type ReviewDamageReportInput = z.infer<typeof reviewDamageReportSchema>;
export type ListDamageReportsQuery = z.infer<
  typeof listDamageReportsQuerySchema
>;
